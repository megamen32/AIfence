#!/bin/bash
set -euo pipefail
cd /home/roomhacker/aifence-move/ops
umask 077
if [[ -f builder-cache.log ]] && (( $(stat -c %s builder-cache.log) > 1048576 )); then mv builder-cache.log builder-cache.log.1; fi
exec >>builder-cache.log 2>&1
date -u
# The user's selected builder is on Kubernetes. Scope this job to the local daemon.
docker --context default builder prune --builder default --filter until=168h --reserved-space 20GB --force
