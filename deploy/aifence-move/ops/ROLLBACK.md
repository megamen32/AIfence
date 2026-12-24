# Откат образов server-100

На server-100 выполните `cd /home/roomhacker/aifence-move/ops`, затем `R=$(cat registry-address)`. Адрес доступен на loopback сервера. В каждой строке первая команда загружает версию, вторая возвращает её исходный локальный тег. При использовании повторяемого тега вроде latest выберите нужную версию по сохранённому тегу id-<64 hex> или digest из журнала публикации. Запущенный контейнер продолжает использовать свой образ до штатного развёртывания приложения.

| Приложение или контейнер | Команды |
|---|---|
| market-watch | `docker pull "$R/history/8702e3ad-c528-45af-8172-00e3be59ae7f:cd1177d28094" && docker tag "$R/history/8702e3ad-c528-45af-8172-00e3be59ae7f:cd1177d28094" 8702e3ad-c528-45af-8172-00e3be59ae7f:cd1177d28094` |
| metrika-analyst | `docker pull "$R/history/6e985f49-ae84-4f6d-b345-edb4ea0d95cf:cd1177d28094" && docker tag "$R/history/6e985f49-ae84-4f6d-b345-edb4ea0d95cf:cd1177d28094" 6e985f49-ae84-4f6d-b345-edb4ea0d95cf:cd1177d28094` |
| wordstat | `docker pull "$R/history/31d1d3e9-2488-47ca-ab01-ddd50afe8882:cd1177d28094" && docker tag "$R/history/31d1d3e9-2488-47ca-ab01-ddd50afe8882:cd1177d28094" 31d1d3e9-2488-47ca-ab01-ddd50afe8882:cd1177d28094` |
| google-trends | `docker pull "$R/history/865ff815-30fb-4a03-983e-300501230909:cd1177d28094" && docker tag "$R/history/865ff815-30fb-4a03-983e-300501230909:cd1177d28094" 865ff815-30fb-4a03-983e-300501230909:cd1177d28094` |
| web-scraper | `docker pull "$R/history/cdd2224a-e2e8-4be8-a325-49fe7fa37be7:cd1177d28094" && docker tag "$R/history/cdd2224a-e2e8-4be8-a325-49fe7fa37be7:cd1177d28094" cdd2224a-e2e8-4be8-a325-49fe7fa37be7:cd1177d28094` |
| competitor-research | `docker pull "$R/history/03dc1bb2-869e-4783-897f-7c7fbc4b395d:cd1177d28094" && docker tag "$R/history/03dc1bb2-869e-4783-897f-7c7fbc4b395d:cd1177d28094" 03dc1bb2-869e-4783-897f-7c7fbc4b395d:cd1177d28094` |
| baserow | `docker pull "$R/history/37aa7358-942e-44c4-acd0-b971e83e0ce9:cd1177d28094" && docker tag "$R/history/37aa7358-942e-44c4-acd0-b971e83e0ce9:cd1177d28094" 37aa7358-942e-44c4-acd0-b971e83e0ce9:cd1177d28094` |
| product-manager | `docker pull "$R/history/01a5630d-261e-4c41-88a7-15fe5bd4fa2b:eadb4406db79" && docker tag "$R/history/01a5630d-261e-4c41-88a7-15fe5bd4fa2b:eadb4406db79" 01a5630d-261e-4c41-88a7-15fe5bd4fa2b:eadb4406db79` |
| aifence-move-baserow-baserow-1 | `docker pull "$R/history/baserow/baserow:2.4.3" && docker tag "$R/history/baserow/baserow:2.4.3" baserow/baserow:2.4.3` |
| aifence-move-metrika-metrika-mcp-1 | `docker pull "$R/history/aifence-metrika-metrika-mcp:server100" && docker tag "$R/history/aifence-metrika-metrika-mcp:server100" aifence-metrika-metrika-mcp:server100` |
| aifence-move-airlock-1 | `docker pull "$R/history/aifence-airlock:personal-0c5951ebb5d3" && docker tag "$R/history/aifence-airlock:personal-0c5951ebb5d3" aifence-airlock:personal-0c5951ebb5d3` |
| aifence-move-frontend-1 | `docker pull "$R/history/aifence-frontend:personal-0c5951ebb5d3" && docker tag "$R/history/aifence-frontend:personal-0c5951ebb5d3" aifence-frontend:personal-0c5951ebb5d3` |
| aifence-move-redmine-mcp-redmine-mcp-1 | `docker pull "$R/history/aifence-redmine-mcp:2.23.0" && docker tag "$R/history/aifence-redmine-mcp:2.23.0" aifence-redmine-mcp:2.23.0` |
| aifence-move-caddy-proxy-1 | `docker pull "$R/history/caddy:2-alpine" && docker tag "$R/history/caddy:2-alpine" caddy:2-alpine` |
| aifence-move-rustfs-1 | `docker pull "$R/history/rustfs/rustfs:latest" && docker tag "$R/history/rustfs/rustfs:latest" rustfs/rustfs:latest` |
| aifence-move-agent-builder-image-1 | `docker pull "$R/history/aifence-agent-builder:be0f9ee03be3" && docker tag "$R/history/aifence-agent-builder:be0f9ee03be3" aifence-agent-builder:be0f9ee03be3` |
| aifence-move-postgres-bootstrap-1 | `docker pull "$R/history/pgvector/pgvector:pg17" && docker tag "$R/history/pgvector/pgvector:pg17" pgvector/pgvector:pg17` |
| aifence-move-agent-base-image-1 | `docker pull "$R/history/aifence-agent-base:be0f9ee03be3" && docker tag "$R/history/aifence-agent-base:be0f9ee03be3" aifence-agent-base:be0f9ee03be3` |
| aifence-move-js-executor-image-1 | `docker pull "$R/history/aifence-js-executor:be0f9ee03be3" && docker tag "$R/history/aifence-js-executor:be0f9ee03be3" aifence-js-executor:be0f9ee03be3` |
| aifence-move-redmine-database-1 | `docker pull "$R/history/postgres:16-alpine" && docker tag "$R/history/postgres:16-alpine" postgres:16-alpine` |
| aifence-move-postgres-1 | `docker pull "$R/history/pgvector/pgvector:pg17" && docker tag "$R/history/pgvector/pgvector:pg17" pgvector/pgvector:pg17` |

## Публикация и хранение

После сборки выполните `./registry-history.py publish имя:версия`. Для выкладки используйте `./registry-deploy.sh имя:новая имя:старая -- команда-выкладки аргументы`. Команда выкладки должна завершаться успешно только после проверки готовности приложения. Для первой версии передайте дефис вместо старого тега. Скрипт сохраняет предыдущую версию перед выкладкой. При успехе он сверяет список тегов, SHA-256 манифеста, локальный RepoDigest, ID образа и ссылки всех контейнеров. Удаление ограничено собственными репозиториями стенда. Образы сторонних проектов только копируются, список находится в registry-candidates.txt.

При потере локального образа до архивации резервный архив стенда и инструкция загрузки указаны в RESTORE.md. Для локального Docker и registry используется один физический HDD. Отказ диска требует отдельной копии.
