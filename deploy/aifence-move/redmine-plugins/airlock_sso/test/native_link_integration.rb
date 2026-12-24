require 'action_dispatch/testing/integration'
require 'nokogiri'
require 'openssl'
require 'json'
require 'base64'
require 'uri'

# Test-only in-process verification key, never changes the deployed trust key.
test_signer = OpenSSL::PKey.generate_key('ED25519')
test_public = OpenSSL::PKey.read(test_signer.public_to_pem)
verify_original = AirlockSso.method(:verify)
AirlockSso.define_singleton_method(:verify) do |payload, signature, method, path, **kwargs|
  verify_original.call(payload,signature,method,path,**kwargs.merge(key: test_public))
end
def assert_test(ok, message)
  raise "CHECK FAILED: #{message}" unless ok
end
def csrf_from(session, action)
  doc=Nokogiri::HTML(session.response.body)
  f=doc.css('form').find { |form| form['action'].to_s.split('?').first == action }
  token=f&.at_css('input[name="authenticity_token"]')&.[]('value')
  assert_test(token.present?,"CSRF form #{action} missing, HTTP #{session.response.status}")
  token
end
def headers_for(signer, sub, method, path, admin=true)
  payload=Base64.urlsafe_encode64(JSON.generate({
    aud: AirlockSso::AUDIENCE, sub: sub, name: 'SSO test fixture', admin: admin,
    method: method, path: path, exp: Time.now.to_i+20, nonce: SecureRandom.uuid
  }),padding:false)
  sig=Base64.urlsafe_encode64(signer.sign(nil,payload),padding:false)
  {'X-Airlock-Redmine-Assertion'=>payload,'X-Airlock-Redmine-Signature'=>sig,'Origin'=>'http://redmine.localhost:42080'}
end
def req(session, signer, sub, method, path, params: nil, admin: true)
  session.public_send(method.downcase,path,params:params,headers:headers_for(signer,sub,method,path,admin))
end
def browser
  s=ActionDispatch::Integration::Session.new(Rails.application)
  s.host! 'redmine.localhost:42080'
  s
end
def begin_login(s,signer,sub,native_login,native_password)
  req(s,signer,sub,'GET','/airlock/account')
  assert_test(s.response.status==200,"account page HTTP #{s.response.status}")
  token=csrf_from(s,'/airlock/account/start')
  req(s,signer,sub,'POST','/airlock/account/start',params:{authenticity_token:token})
  assert_test(s.response.status==302,"start HTTP #{s.response.status}")
  loc=URI.parse(s.response.location).request_uri
  assert_test(loc.start_with?('/login?'),"start didn't redirect to login")
  req(s,signer,sub,'GET',loc)
  assert_test(s.response.status==200 && s.response.body.include?('id="login-form"'),"native login not rendered HTTP #{s.response.status}")
  token=csrf_from(s,'/login')
  req(s,signer,sub,'POST','/login',params:{authenticity_token:token,username:native_login,password:native_password,back_url:'/airlock/account/confirm',login:'Login'})
  assert_test(s.response.status==302 && URI.parse(s.response.location).path=='/airlock/account/confirm',"native login failed HTTP #{s.response.status}")
  req(s,signer,sub,'GET','/airlock/account/confirm')
  assert_test(s.response.status==200 && s.response.body.include?(native_login),"confirmation did not show native account HTTP #{s.response.status}")
end
def current_user(s,signer,sub,admin=true)
  req(s,signer,sub,'GET','/users/current.json',admin:admin)
  assert_test(s.response.status==200,"current user API HTTP #{s.response.status}")
  JSON.parse(s.response.body).fetch('user')
end
before_count=AirlockSso::Identity.count
User.transaction do
  uid=SecureRandom.uuid
  other=SecureRandom.uuid
  native_login="native-test-#{SecureRandom.hex(6)}"
  native=User.new
  native.login=native_login
  native.firstname='Native'
  native.lastname='Fixture'
  native.mail="#{native_login}@example.invalid"
  native.admin=false
  native.status=User::STATUS_ACTIVE
  native.language='ru'
  native.mail_notification='none'
  native.random_password(48)
  fixture_password=native.password
  native.must_change_passwd=false
  native.save!
  s=browser
  api=browser
  first=current_user(api,test_signer,uid)
  assert_test(first['id']!=native.id && first['admin']==true,'automatic account missing')
  begin_login(s,test_signer,uid,native_login,fixture_password)
  token=csrf_from(s,'/airlock/account/confirm')
  req(s,test_signer,uid,'POST','/airlock/account/confirm',params:{authenticity_token:token})
  assert_test(s.response.status==302,"link POST HTTP #{s.response.status}")
  linked=current_user(api,test_signer,uid)
  assert_test(linked['id']==native.id && linked['admin']!=true,'linked identity not applied or elevated')
  req(s,test_signer,uid,'GET','/airlock/account')
  assert_test(s.response.status==200 && s.response.body.include?(native_login),'linked UI identity mismatch')
  puts 'PASS native login, confirmation, UI/API same account and native non-admin privileges'
  b=browser
  o=current_user(browser,test_signer,other)
  assert_test(o['id']!=native.id,'second identity collides')
  begin_login(b,test_signer,other,native_login,fixture_password)
  token2=csrf_from(b,'/airlock/account/confirm')
  req(b,test_signer,other,'POST','/airlock/account/confirm',params:{authenticity_token:token2})
  assert_test(b.response.status==422,'duplicate native binding not rejected')
  assert_test(current_user(browser,test_signer,other)['id']==o['id'],'other identity changed')
  puts 'PASS second identity isolation and duplicate binding rejection'
  req(s,test_signer,uid,'GET','/airlock/account')
  token=csrf_from(s,'/airlock/account/unlink')
  req(s,test_signer,uid,'POST','/airlock/account/unlink',params:{authenticity_token:token})
  assert_test(s.response.status==302,'unlink failed')
  assert_test(current_user(api,test_signer,uid)['id']==first['id'],'automatic identity not restored')
  assert_test(User.exists?(native.id),'native account destroyed')
  puts 'PASS unlink restores automatic user without deleting native user'
  raise ActiveRecord::Rollback
end
assert_test(AirlockSso::Identity.count==before_count,'fixture cleanup failed')
puts 'PASS all native-link fixtures rolled back'

before_count=AirlockSso::Identity.count
User.transaction do
  uid=SecureRandom.uuid
  s=browser
  account=current_user(s,test_signer,uid)
  owner=User.find(account['id'])
  req(s,test_signer,uid,'PUT','/my/account.json',params:{user:{firstname:'Coverage preference'}})
  assert_test(s.response.status==204,"own account update HTTP #{s.response.status}")
  assert_test(owner.reload.firstname=='Coverage preference','own account update not persisted')
  tag="coverage-repo-#{SecureRandom.hex(5)}"
  p=Project.new(name:tag,identifier:tag,is_public:false,enabled_module_names:['issue_tracking','repository'])
  p.trackers=Tracker.all
  p.save!
  issue=Issue.create!(project:p,tracker:Tracker.first,author:owner,subject:tag,status:IssueStatus.first,priority:IssuePriority.default || IssuePriority.first)
  # Fixture only: controller uses a committed changeset record, not repository network access.
  repo=Repository::Git.create!(project:p,identifier:'fixture',url:'/tmp/airlock-coverage-fixture.git',root_url:'/tmp/airlock-coverage-fixture.git')
  revision=SecureRandom.hex(20)
  change=Changeset.create!(repository:repo,revision:revision,scmid:revision,committed_on:Time.current,commit_date:Date.current,comments:'Coverage fixture',committer:'Coverage fixture')
  path="/projects/#{p.id}/repository/fixture/revisions/#{revision}/issues"
  req(s,test_signer,uid,'POST',path+'.json',params:{issue_id:issue.id})
  assert_test(s.response.status==204,"repository relation create HTTP #{s.response.status}")
  assert_test(change.reload.issues.include?(issue),'repository relation not persisted')
  req(s,test_signer,uid,'DELETE',path+"/#{issue.id}.json")
  assert_test(s.response.status==204,"repository relation delete HTTP #{s.response.status}")
  assert_test(!change.reload.issues.include?(issue),'repository relation not removed')
  puts 'PASS account update and repository changeset relation add/remove'
  raise ActiveRecord::Rollback
end
assert_test(AirlockSso::Identity.count==before_count,'extra fixture cleanup failed')
puts 'PASS repository/account fixtures rolled back'
