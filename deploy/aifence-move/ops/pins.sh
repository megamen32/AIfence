#!/bin/bash
set -eu
cd "$(dirname "$(realpath "$0")")"
while read -r slug ref; do
    name=keep-img-$slug
    id=$(docker image inspect -f '{{.Id}}' "$ref")
    # The host image sweep exempts backup tags, even during stub renewal.
    backup_tag="aifence-move-backup/$slug:${ref##*:}"
    current=$(docker image inspect -f '{{.Id}}' "$backup_tag" 2>/dev/null || true)
    if [[ -z $current ]]; then
        docker tag "$id" "$backup_tag"
    else
        [[ $current == "$id" ]]
    fi
    if ! docker container inspect "$name" >/dev/null 2>&1; then
        docker create --network none --name "$name" --label stand=aifence-move --label com.docker.compose.project=aifence-move --restart=no "$ref" >/dev/null
    fi
    [[ $(docker inspect -f '{{.Image}} {{index .Config.Labels "stand"}}' "$name") == "$id aifence-move" ]]
done <apps.tsv
