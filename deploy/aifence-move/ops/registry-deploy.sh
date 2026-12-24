#!/bin/bash
# Usage: registry-deploy.sh new:tag previous:tag -- command [args...]
set -euo pipefail
ops=/home/roomhacker/aifence-move/ops
[[ $# -ge 4 && $3 = -- ]]
current=$1
previous=$2
shift 3
# Publish the prior version while it is still available.
if [[ $previous != - ]]; then "$ops/registry-history.py" publish "$previous"; fi
"$@"
if [[ $previous == - ]]; then
    "$ops/registry-history.py" publish "$current"
else
    "$ops/registry-history.py" deployed "$current" "$previous"
fi
