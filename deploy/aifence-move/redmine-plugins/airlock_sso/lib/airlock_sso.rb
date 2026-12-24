require 'openssl'
require 'base64'
require 'json'

module AirlockSso
  AUDIENCE = 'redmine:macbook-m1-local'.freeze
  KEY_PATH = '/run/airlock-sso/public.pem'.freeze
  UUID = /\A[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\z/.freeze
  class InvalidAssertion < StandardError; end
  class Identity < ActiveRecord::Base
    self.table_name = 'airlock_identities'
  end

  def self.verify(payload, signature, method, path, key: nil, now: Time.now.to_i)
    raise InvalidAssertion unless payload.is_a?(String) && payload.bytesize.between?(1, 8192) &&
      signature.is_a?(String) && signature.bytesize.between?(1, 128)
    key ||= OpenSSL::PKey.read(File.read(KEY_PATH))
    raise InvalidAssertion unless key.verify(nil, Base64.urlsafe_decode64(signature), payload)
    claims = JSON.parse(Base64.urlsafe_decode64(payload))
    raise InvalidAssertion unless claims.is_a?(Hash) && claims['aud'] == AUDIENCE &&
      claims['sub'].is_a?(String) && UUID.match?(claims['sub']) && claims['sub'] != '00000000-0000-0000-0000-000000000000' &&
      claims['exp'].is_a?(Integer) && claims['exp'] >= now && claims['exp'] <= now + 30 &&
      claims['method'] == method && claims['path'] == path &&
      claims['nonce'].is_a?(String) && UUID.match?(claims['nonce']) &&
      [true, false].include?(claims['admin']) && claims['name'].is_a?(String)
    claims
  rescue ArgumentError, JSON::ParserError, OpenSSL::PKey::PKeyError, Errno::ENOENT
    raise InvalidAssertion
  end

  def self.resolve(claims)
    id = claims.fetch('sub')
    # Never match an existing Redmine user by email or login. Only the durable
    # mapping created in the same transaction is authoritative.
    identity = Identity.find_by(airlock_id: id)
    unless identity
      begin
        identity = Identity.transaction do
          login = "airlock-#{id.delete('-')}"
          name = claims['name'].to_s.strip
          user = User.new
          user.login = login
          user.firstname = name.empty? ? 'Airlock' : name[0,30]
          user.lastname = 'Airlock'
          # Do not use a display-only email claim for native password recovery.
          user.mail = "#{login}@airlock.invalid"
          user.admin = claims['admin']
          user.status = User::STATUS_ACTIVE
          user.mail_notification = 'none'
          user.language = 'ru'
          user.random_password(48)
          user.must_change_passwd = false
          user.save!
          Identity.create!(airlock_id: id, user_id: user.id)
        end
      rescue ActiveRecord::RecordNotUnique, ActiveRecord::RecordInvalid
        identity = Identity.find_by(airlock_id: id)
        raise InvalidAssertion unless identity
      end
    end
    user = User.active.find_by(id: identity.native_user_id || identity.user_id)
    raise InvalidAssertion unless user
    if identity.native_user_id.nil? && user.admin? != claims['admin']
      user.update!(admin: claims['admin'])
    end
    user
  end

  LINK_COOKIE = :airlock_link
  LINK_TTL = 5.minutes
  class LinkError < StandardError; end

  def self.link_attempt(claims, cookie)
    return unless claims && cookie.is_a?(Hash) && cookie['sub'] == claims['sub']
    id = cookie['nonce']
    return unless id.is_a?(String) && UUID.match?(id)
    Identity.where(airlock_id: claims['sub'], link_nonce: id)
            .where('link_expires_at > ?', Time.current).first
  end

  def self.bind_native!(claims, nonce, user)
    raise LinkError, 'Нужен подтверждённый вход в Redmine' unless user&.active? && user.logged?
    raise LinkError, 'Сначала завершите обязательную смену пароля или 2FA' if user.must_change_password? || user.must_activate_twofa?
    Identity.transaction do
      identity = Identity.lock.find_by!(airlock_id: claims.fetch('sub'))
      raise LinkError, 'Срок попытки входа истёк' unless identity.link_nonce == nonce && identity.link_expires_at && identity.link_expires_at > Time.current
      user = User.lock.find(user.id)
      raise LinkError, 'Аккаунт неактивен' unless user.active?
      if Identity.exists?(user_id: user.id)
        raise LinkError, 'Автоматический аккаунт Airlock нельзя привязать как внешний'
      end
      if Identity.where(native_user_id: user.id).where.not(id: identity.id).exists?
        raise LinkError, 'Этот аккаунт Redmine уже привязан к другому пользователю Airlock'
      end
      identity.update!(native_user_id: user.id, link_nonce: nil, link_expires_at: nil)
    end
  rescue ActiveRecord::RecordNotUnique
    raise LinkError, 'Этот аккаунт Redmine уже привязан'
  end

  module NativeLogin
    private
    def successful_authentication(user)
      attempt = airlock_link_attempt
      if attempt
        params[:back_url] = '/airlock/account/confirm'
        # Native password and second-factor checks occur before this hook.
        # Never carry Redmine's optional long-lived autologin cookie into SSO.
        params.delete(:autologin)
      end
      super
      if attempt && user.active? && !user.must_change_password? && !user.must_activate_twofa?
        session[:airlock_link_proof] = {'nonce'=>attempt.link_nonce,'user_id'=>user.id}
      end
    end
  end

  module Controller
    private
    def airlock_link_attempt
      return unless @airlock_claims
      AirlockSso.link_attempt(@airlock_claims, cookies.encrypted[AirlockSso::LINK_COOKIE])
    end

    def airlock_native_login_route?
      return false if api_request?
      (controller_path == 'account' && %w[login twofa twofa_confirm twofa_resend].include?(action_name)) ||
        (controller_path == 'airlock_accounts' && action_name == 'confirm')
    end

    def find_current_user
      payload = request.headers['X-Airlock-Redmine-Assertion']
      signature = request.headers['X-Airlock-Redmine-Signature']
      return super if payload.blank? && signature.blank?
      claims = AirlockSso.verify(payload, signature, request.request_method, request.original_fullpath)
      @airlock_claims = claims
      # Only an explicit, short-lived, caller-bound attempt may use native
      # login. Everywhere else (including REST tools) the mapping is mandatory.
      return super if airlock_native_login_route? && airlock_link_attempt
      if api_request?
        raise Unauthorized unless Setting.rest_api_enabled? && accept_api_auth?
        user = AirlockSso.resolve(claims)
      else
        user = AirlockSso.resolve(claims)
        if session[:user_id].to_i != user.id || !session[:tk]
          # Only safe navigations can start a new native browser session.
          raise Unauthorized unless request.get? || request.head?
          self.logged_user = user
        end
      end
      user.remote_ip = request.remote_ip
      user
    rescue AirlockSso::InvalidAssertion
      raise Unauthorized
    end
  end
end
