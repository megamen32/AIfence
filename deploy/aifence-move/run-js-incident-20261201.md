# run_js incident — 2026-12-01

Target: https://move.aifence.bezrabotnyi.com; verified PUBLIC_URL and compose project aifence-move on roomhacker-server-100 via server88 SSH alias 100.

Symptom: Docker container-create request reaches context deadline before JavaScript executes.
Hypothesis: shared HDD Docker storage stalls synchronous overlay lifecycle operations.
RED: hardened diagnostic executor create took 44.359 s; subsequent attempts exceeded 70/50/100 s. No scripts or user callbacks submitted.
Evidence: /var/lib/docker is /dev/sda1[/docker], overlay2/ext4. HDD utilization 84–93%; sampled write latency 658 ms. Docker goroutines block in overlay2 Unmount and layer creation; kernel stacks show ovl_sync_fs -> sync_filesystem -> writeback_inodes_sb -> wb_wait_for_completion, and ext4 journal waits. SMART health passes, no pending/reallocated sectors or kernel storage errors observed. Docker storage has 4.3 TB free and 64% free inodes. JS executor image is present (aifence-js-executor:be0f9ee03be3, Deno 2.9.6), no concurrent airlock-js containers.
Changes tried: temporary Docker-main-thread I/O priority and temporary idle I/O scheduling for exact four background bulk-copy PIDs; no improvement; all original priorities restored and verified. Scheduling receipt: run-js-io-priority-20261201.json.
No code/config/timeout/security changes, database writes, user-session access, service restarts or pruning.
RETEST: container creation remains too slow; packaged executor smoke could not start. No authenticated run_js end-to-end available.
Next level: obtain approval/coordinate with owners to pause or materially rate-limit shared-HDD bulk-copy and broad filesystem-scan jobs, then repeat one exact hardened create + packaged js-executor-check and authenticated run_js. Dedicated fast Docker storage is a larger coordinated repair, not applied.
Daemon stack receipts: /var/run/docker/goroutine-stacks-2026-12-01T001015+0300.log and /var/run/docker/goroutine-stacks-2026-12-01T001308+0300.log.
