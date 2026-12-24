#!/bin/bash
set -euo pipefail
umask 077
cd /home/roomhacker/aifence-move
stamp=${1:-$(date -u +%Y%m%dT%H%M%SZ)}
[[ $stamp =~ ^[0-9]{8}T[0-9]{6}Z$ ]]
hdd=/srv/storage/backups/aifence-move/$stamp
cloud=/home/roomhacker/.local/share/spacedrive/mounts/yadisk
mountpoint -q /srv/storage
# Apps were recorded from the stand. Airlock can remove their containers while idle.
stack_refs=$(docker inspect -f '{{.Config.Image}}' aifence-move-{airlock,agent-builder-image,agent-base-image,js-executor-image}-1)
[[ $(wc -l <<< "$stack_refs") == 4 ]]
[[ $(awk 'NF!=2{bad=1} END{print bad?0:NR}' ops/apps.tsv) == 8 ]]
mapfile -t images < <({ cut -f2 ops/apps.tsv; echo "$stack_refs"; } | sort -u)
[[ ${#images[@]} == 12 ]]
size=$(docker image inspect -f '{{.Size}}' "${images[@]}" | awk '{s+=$1}END{printf "%.0f",s}')
space(){ df -B1 --output=avail "$1" | tail -1; }
(( $(space /srv/storage) > size*2 ))
mkdir -p "$hdd"
cd "$hdd"
[[ ! -e images.tar.zst ]]
for ref in "${images[@]}"; do
    id=$(docker image inspect -f '{{.Id}}' "$ref")
    printf '%s\t%s\n' "$ref" "$id"
done >inventory.tsv
docker save "${images[@]}" | zstd -q -T4 -3 > images.tar.zst.part
zstd -qt images.tar.zst.part
tar --zstd -tf images.tar.zst.part > archive.list
tar --zstd -xOf images.tar.zst.part manifest.json | python3 /home/roomhacker/aifence-move/ops/check-manifest.py inventory.tsv
mv images.tar.zst.part images.tar.zst
sha256sum images.tar.zst > SHA256SUMS
printf '%s\n' "${images[@]}" > images.txt
echo "HDD $hdd $(stat -c %s images.tar.zst)"
if mountpoint -q "$cloud" && [[ -w $cloud ]] && (( $(space "$cloud") >= 20000000000 && $(space "$cloud") >= 2*size )); then
 dest="$cloud/aifence-move/$stamp"
 mkdir -p "$dest"
 cp images.tar.zst "$dest/images.tar.zst.part"
 cd "$dest"
 [[ $(sha256sum images.tar.zst.part | cut -d' ' -f1) = $(cut -d' ' -f1 "$hdd/SHA256SUMS") ]]
 mv images.tar.zst.part images.tar.zst
 cp "$hdd"/{SHA256SUMS,images.txt,inventory.tsv} .
 echo "YADISK $dest"
fi
