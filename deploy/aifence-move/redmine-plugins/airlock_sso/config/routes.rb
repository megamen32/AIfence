get 'airlock/account', to: 'airlock_accounts#show', as: 'airlock_account'
post 'airlock/account/start', to: 'airlock_accounts#start'
match 'airlock/account/confirm', to: 'airlock_accounts#confirm', via: [:get,:post]
post 'airlock/account/unlink', to: 'airlock_accounts#unlink'
post 'airlock/account/cancel', to: 'airlock_accounts#cancel'
