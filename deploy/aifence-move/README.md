# aifence-move: стенд на server-100 (снят 24.12.2026)

Код стенда aifence-move, который работал на server-100 до 24.12.2026: compose-файлы Baserow и Redmine,
MCP-приложения metrika и redmine-mcp, плагин Redmine airlock_sso, маршруты Caddy для market-iframe и
служебные скрипты ops (здоровье, бэкапы, прогрев, проверки).

Секретов здесь нет: скрипты читают их из `../secrets/` и `/run/secrets/`, которых в репозитории нет.
Логи, дампы, заметки об инцидентах и код самого Airlock сюда не входят.
