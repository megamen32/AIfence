#!/bin/bash
# Migrate only the empty stubs created for this stand. Retain the original
# image reference until the replacement has the live project's sweep exemption.
set -euo pipefail
cd "$(dirname "$(realpath "$0")")"
exec 8>pins.lock
flock -n 8 || exit 1
while read -r slug ref; do
    name=keep-img-$slug
    id=$(docker image inspect -f '{{.Id}}' "$ref")
    labels=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$name")
    [[ $labels != aifence-move ]] || continue
    check=$(docker inspect -f '{{.Image}} {{index .Config.Labels "stand"}} {{.State.Status}} {{len .Mounts}}' "$name")
    [[ $check == "$id aifence-move created 0" ]]
    old=$(docker inspect -f '{{.Id}}' "$name")
    docker create --network none --name "$name-new" --label stand=aifence-move --label com.docker.compose.project=aifence-move --restart=no "$ref" >/dev/null
    docker rename "$old" "$name-initial"
    docker rename "$name-new" "$name"
    [[ $(docker inspect -f '{{.Image}} {{index .Config.Labels "com.docker.compose.project"}}' "$name") == "$id aifence-move" ]]
    docker rm "$old" >/dev/null
    echo "$slug protected"
done <apps.tsv
