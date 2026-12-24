# Очистка server-100, 30 ноября 2026

Исходно: `/dev/nvme0n1p5` 1.8T, свободно около 5.0G, 100%. HDD `/mnt/seagate-exos-6tb` — `/dev/sda1`, свободно 4.5T.

## Завершено

- Docker data-root `/var/lib/docker` проверен на `/dev/sda1`, Docker daemon не перезапускался.
- `docker builder prune -af` запущен фоново. Лог: `/tmp/builder-prune.log`.
- `/home/roomhacker/aifence-stand-20261128-0657.tar.zst` 2.7G, `...0724.tar.zst` 2.7G, `...0838.tar.zst` 2.7G, `stage3c_best.tar.gz` 1.1G, cudnn `.deb` 1.5G перенесены в `/mnt/seagate-exos-6tb/server100-offload/home-archives/`. LM Studio AppImage 1009M там же.
- `/var/log/auth.log` и `/var/log/syslog` обнулены. Journald vacuum освободил 232M.
- Временный `README.md` из `/tmp/gm-recovery` был ошибочно удалён незавершённым переносом и восстановлен из копии `server100-offload/paths/test2`. Полный перенос этой директории не завершён.

## В процессе

- Копируются без удаления источника до проверки размера: `gptadmin-worktrees` 47G, `omniroute-releases` 27G, `herder-artifacts/releases` 9.9G, `/tmp/opencode` 8.9G. PID и логи `cp-gpt2.log`, `cp-0.log`–`cp-2.log`. После совпадения размеров создать symlink и удалить исходник только для каталогов без открытых процессов.

Нельзя считать цель 200G достигнутой до завершения копий и live-проверки стенда.

## Последнее состояние после возобновления

К 19:10 UTC безопасно освобождено ещё около 64G за счёт обнуления содержимого временных build/cache деревьев `/tmp/gm-recovery/target`, `/tmp/opencode`, `/home/roomhacker/airlock-admin/.tmp`, а также двух кэшей hx. Источники оставлены с каталогами, файлы были кэшами и не используются сервисами. Свободно 18G до этого шага и около 83G после него.

Копии четырёх крупных каталогов запущены отдельно с `cp -a` и пока не завершены. Их нельзя считать перенесёнными или удалять источники до сверки размеров и file count. Один частичный перенос `herder-artifacts/releases` существует на HDD. Тестовые файлы `test` и `test2` в `server100-offload/paths` — служебные квитанции, не часть исходных данных.

## Пауза владельца, 1 декабря 2026

По решению владельца расследование `demo-api`, registry и новые изменения остановлены. Актуальный SSD: 182G свободно, 91%. HDD: 4.3T свободно.

Все источники незавершённых копий сохранены. Проверка не подтвердила полное совпадение размеров и file count, поэтому ни один из этих источников не удалён и symlink на его место не создан. В каталоге HDD остаются частичные копии `copies/gptadmin-worktrees`, `copies/omniroute-releases`, `copies/herder-releases`, `copies/tmp-opencode`; требуют отдельного решения перед продолжением.

Последний доступный live-сигнал стенда на момент паузы: публичный `/health` HTTP 200, 8 агентов, Baserow и PostgreSQL Up. `health.log` перед паузой содержал `demo-api` и не был исправлен.
