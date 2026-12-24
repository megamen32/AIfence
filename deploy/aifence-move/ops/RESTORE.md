# Восстановление образов стенда на server-100

Архив от 29 ноября 2026 г. содержит образы восьми приложений и четырёх компонентов Airlock. При восстановлении выберите каталог с полной копией.

```bash
cd /srv/storage/backups/aifence-move/20261129T182846Z
# Или используйте копию на Яндекс Диске
# cd /home/roomhacker/.local/share/spacedrive/mounts/yadisk/aifence-move/20261129T182846Z
sha256sum --check SHA256SUMS && zstd -t images.tar.zst && (set -o pipefail; zstd -dc images.tar.zst | docker load)
while read -r ref; do docker image inspect --format '{{.Id}}' "$ref" || break; done <images.txt
```

| Приложение | Тег в архиве |
|---|---|
| market-watch | `8702e3ad-c528-45af-8172-00e3be59ae7f:cd1177d28094` |
| metrika-analyst | `6e985f49-ae84-4f6d-b345-edb4ea0d95cf:cd1177d28094` |
| wordstat | `31d1d3e9-2488-47ca-ab01-ddd50afe8882:cd1177d28094` |
| google-trends | `865ff815-30fb-4a03-983e-300501230909:cd1177d28094` |
| web-scraper | `cdd2224a-e2e8-4be8-a325-49fe7fa37be7:cd1177d28094` |
| competitor-research | `03dc1bb2-869e-4783-897f-7c7fbc4b395d:cd1177d28094` |
| baserow | `37aa7358-942e-44c4-acd0-b971e83e0ce9:cd1177d28094` |
| product-manager | `01a5630d-261e-4c41-88a7-15fe5bd4fa2b:eadb4406db79` |
| airlock | `aifence-airlock:personal-0c5951ebb5d3` |
| agent-base-image | `aifence-agent-base:be0f9ee03be3` |
| agent-builder-image | `aifence-agent-builder:be0f9ee03be3` |
| js-executor-image | `aifence-js-executor:be0f9ee03be3` |

После загрузки верните ссылки на резервные теги и проверьте стенд через публичный вход.

```bash
cd /home/roomhacker/aifence-move/ops
./pins.sh && ./warm.sh && ./health.sh
cat warm.http
tail -3 health.log
```

Признаки восстановления: восемь строк с `chat=200 app=200`, затем `OK health=200 hosts401=8 agentsUp=8`. Файл `ALERT` содержит последнюю неисправность, сохранившуюся при повторной проверке через минуту. База и пользовательские данные хранятся отдельно от архива образов.

### PostgreSQL 17.11 в контейнере с PostgreSQL в роли PID 1

На этом стенде Docker завершал оболочку проверки готовности через три секунды. Оставшийся дочерний процесс `pg_isready` переходил к PostgreSQL. Его код 2 запускал аварийное восстановление всей базы. Доказательства по PID и времени сохранены в `postgres-20261129.txt`.

При обычном старте контейнера установленная проверка сохраняется. Если контейнер когда-либо заменят таким же образом с исходной проверкой `CMD-SHELL pg_isready -U ...`, восстановите проверку из каталога `ops`. Команда копирует её только по свободному пути.

```bash
cd /home/roomhacker/aifence-move/ops
docker exec aifence-move-postgres-1 test ! -e /usr/local/bin/pg_isready &&
  docker cp pg-health-probe aifence-move-postgres-1:/usr/local/bin/pg_isready
docker inspect -f '{{.State.Health.Status}}' aifence-move-postgres-1
```

### От чего защищены образы

| Задание server-100 | Область действия |
|---|---|
| `server100-image-retention.timer` | Ежечасно удаляет неиспользуемые образы старше 24 часов. Учитывает ссылки контейнеров и резервные теги. |
| `server100-docker-tag-depth-retention.timer` и пользовательский cron в 05:40 МСК | Запускают удаление старых тегов сверх трёх в одном репозитории. Учитывают ссылки контейнеров. |
| `server100-docker-prune.timer` | Настроен на очистку кэша сборки и образов без тегов. При обследовании таймер имел статус failed. |
| `server100-container-retention.timer` | С 30 ноября по московскому времени хранит остановленные контейнеры минимум 60 дней (1440 часов). Сохраняет контейнеры активного Compose-проекта. |

У каждого агентского образа есть контейнер `keep-img-<приложение>` в состоянии created, метка действующего проекта и резервный тег `aifence-move-backup/<приложение>:<версия>`. Раз в час `pins.sh` сверяет ссылки. Исторический журнал подтверждает исчезновение тегов после удаления простаивающих контейнеров Airlock. Какое именно задание удалило семь тегов, установить по сохранившимся записям не удалось.

На ревизии Airlock `0c5951ebb5d3` в `container/docker.go` установлен фиксированный простой 10 минут, таймер проверяет его раз в минуту. Прогрев использует TLS-вход стенда на сервере 100. Публичный `/health` проверяется через DNS. Для проверки извне Mac вернул 200 от стенда и 401 от каждого из восьми хостов.

### Квитанции проверки 29 ноября

* `proof.log` содержит остановку Google Trends, проверку HTTP 401 через 72 секунды, новый PID keeper и наблюдение за ID и временем запуска восьми контейнеров в течение 15 минут.
* `restore-snapshot.log` подтверждает условную запись исходного объекта Web Scraper из архива тома и совпадение SHA‑256 после чтения через S3. `scraper-after-green.log` содержит HTTP 200 и три из трёх названий источников в HTML демопользователя.
* `health.log` фиксирует рабочие проверки и интервалы отказа. Во время большой нагрузки на HDD RustFS регистрировал тайм-ауты проверки диска. Для сравнения внешней доступности и состояния приложения используются публичный URL, TLS-вход на сервере и реальная авторизация.

Размер проверенного архива составляет 2 268 822 050 байт. SHA-256 обеих копий совпадает после независимого скачивания через API Яндекс Диска.

```text
013018b53c080c43ac6afe5cd4f27075431d4312e7cd05beada474d7d8fe29ef  images.tar.zst
```

Файлы `backup-verification.log` и `remote-readback.log` подтверждают проверку размера, манифеста и содержимого архива.
