#!/bin/bash
set -euo pipefail
cd /home/roomhacker/aifence-move/ops
addr=$(cat registry-address)
version=$(date -u +%Y%m%dT%H%M%SZ)
ref="registry-proof:$version"
remote="$addr/history/$ref"
work=$(mktemp -d ./registry-proof.XXXXXXXX)
trap 'rm -rf "$work"' EXIT
printf '%s\n' "$version" >"$work/receipt"
iid=$(tar -C "$work" -cf - receipt | docker import - "$ref")
./registry-history.py publish "$ref"
digest=$(docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' "$iid" | awk -v repo="$addr/history/registry-proof@" 'index($0,repo)==1')
[[ $digest =~ @sha256:[0-9a-f]{64}$ ]]
for tag in "$ref" "$remote"; do
    users=$(docker ps -aq --filter ancestor="$iid")
    [[ -z $users ]]
    [[ $(docker image inspect -f '{{.Id}}' "$tag") == "$iid" ]]
    docker image rm --no-prune "$tag"
done
if docker image inspect "$iid" >/dev/null 2>&1; then exit 1; fi
docker pull "$remote"
[[ $(docker image inspect -f '{{.Id}}' "$remote") == "$iid" ]]
docker image inspect -f '{{range .RepoDigests}}{{println .}}{{end}}' "$remote" | grep -Fx -- "$digest"
docker tag "$remote" "$ref"
echo "rollback verified $iid $digest"
