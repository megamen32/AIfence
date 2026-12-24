require_relative 'lib/airlock_sso'
Redmine::Plugin.register :airlock_sso do
  name 'Airlock SSO'
  author 'Airlock integration'
  description 'Verified external identity and automatic account provisioning'
  version '1.1.0'
  menu :account_menu, :airlock_account, {controller: 'airlock_accounts', action: 'show'}, caption: 'Аккаунт Airlock / Redmine', if: Proc.new { User.current.logged? }
end
ApplicationController.prepend(AirlockSso::Controller) unless ApplicationController.ancestors.include?(AirlockSso::Controller)

AccountController.prepend(AirlockSso::NativeLogin) unless AccountController.ancestors.include?(AirlockSso::NativeLogin)
