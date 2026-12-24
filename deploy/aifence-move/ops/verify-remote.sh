#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$(realpath "$0")")"
snapshot=20261129T182846Z
while ! rg -q '^Yandex remote hash OK' backup-verification.log; do
    [[ ! -f BACKUP-FAILED ]] || exit 1
    sleep 30
done
hdd=/srv/storage/backups/aifence-move/$snapshot
fifo_dir=$(mktemp -d ./verify.XXXXXXXX)
trap 'rm -rf -- "$fifo_dir"' EXIT
mkfifo "$fifo_dir/hash"
sha256sum <"$fifo_dir/hash" >"$fifo_dir/digest" &
hash_pid=$!
rclone cat "yadisk:aifence-move/$snapshot/images.tar.zst" --low-level-retries 2 |
    tee "$fifo_dir/hash" |
    zstd -dc |
    tar -tf - > "$fifo_dir/contents"
wait "$hash_pid"
digest=$(cut -d' ' -f1 "$fifo_dir/digest")
[[ $digest == "$(cut -d' ' -f1 "$hdd/SHA256SUMS")" ]]
cmp "$fifo_dir/contents" "$hdd/archive.list"
printf 'Yandex independent API readback SHA256 %s; zstd and tar OK\n' "$digest"
