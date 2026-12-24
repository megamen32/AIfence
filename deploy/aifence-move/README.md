# aifence-move: стенд на server-100 (снят 24.12.2026)

Код стенда aifence-move, который работал на server-100 до 24.12.2026: compose-файлы Baserow и Redmine,
MCP-приложения metrika и redmine-mcp, плагин Redmine airlock_sso, маршруты Caddy для market-iframe и
служебные скрипты ops (здоровье, бэкапы, прогрев, проверки).

Секретов здесь нет: скрипты читают их из `../secrets/` и `/run/secrets/`, которых в репозитории нет.
Логи, дампы, заметки об инцидентах и код самого Airlock сюда не входят.

## Дополнение 24.12.2026: остаток приватного архива

Добавлены: развёртывание UserIO на стенде (compose, деплой-квитанции Airlock, приложение airlock-app кабинета UserIO),
compose-файлы Airlock стенда, Dockerfile-оверлеи сборки, заметки об инцидентах и runbook'и ops.

Не добавлены:
- исходники UserIO: это ревизия, уже опубликованная в megamen32/universal-userio (USERIO_REVISION в compose.yaml);
- apps/userio/private (ключ сервиса и env владельца), ops/object-key, снятые ответы и заголовки входа, логи, бинарь pg-health-probe;
- airlock/db, airlock/caddy, неотправленный коммит и правка Airlock: это код закрытого репозитория airlockrun/airlock-internal.
