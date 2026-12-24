#!/bin/bash
set -eu
cd "$(dirname "$0")"
umask 077
source auth.sh
curl_route=(--resolve '*:443:192.168.2.100')
tmp=$(mktemp -d ./jury.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
login
python3 jury-chat.py "$tmp" "$@"
