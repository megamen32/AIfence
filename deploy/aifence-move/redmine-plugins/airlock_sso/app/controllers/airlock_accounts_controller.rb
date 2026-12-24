class AirlockAccountsController < ApplicationController
  before_action :require_airlock_identity
  before_action :require_login, except: [:confirm]
  def show
    @identity = identity
  end

  def start
    i = identity
    nonce = SecureRandom.uuid
    expiry = Time.current + AirlockSso::LINK_TTL
    i.update!(link_nonce: nonce, link_expires_at: expiry)
    # Separate encrypted cookie survives Redmine's normal reset_session on login.
    cookies.encrypted[AirlockSso::LINK_COOKIE] = {
      value: {'sub'=>@airlock_claims['sub'],'nonce'=>nonce},
      expires: expiry, httponly: true, same_site: :lax, secure: request.ssl?, path: '/'
    }
    self.logged_user = nil
    redirect_to signin_path(back_url: '/airlock/account/confirm')
  end

  def confirm
    attempt = airlock_link_attempt
    proof = session[:airlock_link_proof]
    if !attempt
      return redirect_to airlock_account_path, alert: 'Начните привязку аккаунта заново'
    end
    unless User.current.logged? && proof.is_a?(Hash) &&
      proof['nonce'] == attempt.link_nonce && proof['user_id'].to_i == User.current.id &&
      User.verify_session_token(User.current.id, session[:tk]) &&
      !User.current.must_change_password? && !User.current.must_activate_twofa?
      return redirect_to signin_path(back_url: '/airlock/account/confirm')
    end
    @native_user = User.current
    if request.post?
      AirlockSso.bind_native!(@airlock_claims, attempt.link_nonce, @native_user)
      clear_link_cookie
      self.logged_user = nil
      redirect_to airlock_account_path, notice: 'Аккаунт Redmine подключён. ИИ использует его права.'
    end
  rescue AirlockSso::LinkError => e
    flash.now[:error] = e.message
    render :confirm, status: :unprocessable_entity
  end

  def unlink
    i = identity
    i.with_lock { i.update!(native_user_id: nil, link_nonce: nil, link_expires_at: nil) }
    clear_link_cookie
    self.logged_user = nil
    redirect_to airlock_account_path, notice: 'Возвращён автоматический аккаунт Airlock'
  end

  def cancel
    i = identity
    i.update!(link_nonce: nil, link_expires_at: nil)
    clear_link_cookie
    redirect_to airlock_account_path
  end

  private
  def require_airlock_identity
    return if @airlock_claims
    deny_access
  end

  def identity
    AirlockSso::Identity.find_by!(airlock_id: @airlock_claims.fetch('sub'))
  end

  def clear_link_cookie
    cookies.delete(AirlockSso::LINK_COOKIE, path: '/')
    session.delete(:airlock_link_proof)
  end
end
