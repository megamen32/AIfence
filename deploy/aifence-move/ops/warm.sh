#!/bin/bash
set -eu -o pipefail
umask 077
cd "$(dirname "$(realpath "$0")")"
exec 8>warm.lock
flock -n 8 || exit 0
source auth.sh
# Same public TLS vhost via server-100 ingress, avoiding WAN hairpin timeouts.
curl_route=(--resolve "*:443:192.168.2.100")
tmp=$(mktemp -d ./warm.XXXXXXXX)
trap 'rm -rf -- "$tmp"' EXIT
warm() {
    local slug=$1 id=${2%:*} state chat app chat_seconds app_seconds measurement chat_rc=0 app_rc=0
    state=$(docker inspect -f '{{.State.Status}}' "airlock-agent-$id" 2>/dev/null || true)
    if [[ $state == exited || $state == created ]]; then docker start "airlock-agent-$id" >/dev/null || return 1; fi
    local -a request=(curl "${curl_route[@]}" -s --max-time 38 -o /dev/null -w '%{http_code} %{time_total}' -b "$tmp/cookies" -H @"$tmp/header")
    measurement=$("${request[@]}" "https://$domain/chat?app=$id") || chat_rc=$?
    read -r chat chat_seconds <<< "${measurement:-000 0}"
    printf '%s chat=%s app=pending\n' "$slug" "$chat" > "$tmp/$slug.http"
    local path=/
    # Market Watch renders catalog aggregates on GET /. Warm a bundled asset.
    [[ $slug != market-watch ]] || path=/static/price-history.e17cceade967069223946f633a2e003c72cddc4acbf5b8333fac15b2c88eac8c.js
    [[ $slug != baserow ]] || path=/all-workspaces
    measurement=$("${request[@]}" "https://$slug.$domain$path") || app_rc=$?
    read -r app app_seconds <<< "${measurement:-000 0}"
    printf '%s chat=%s app=%s chat_seconds=%s app_seconds=%s chat_curl=%s app_curl=%s\n' "$slug" "$chat" "$app" "$chat_seconds" "$app_seconds" "$chat_rc" "$app_rc" > "$tmp/$slug.http"
    [[ $chat == 200 && $app == 200 && $chat_rc == 0 && $app_rc == 0 ]] &&
        [[ $(docker inspect -f '{{.State.Running}}' "airlock-agent-$id" 2>/dev/null) == true ]]
}
if [[ $(curl "${curl_route[@]}" -s --max-time 6 -o /dev/null -w '%{http_code}' "https://$domain/health") != 200 ]]; then
    echo stand-health > "$tmp/stand.fail"
elif login 2>/dev/null; then
    pids=()
    while read -r slug ref; do
        (warm "$slug" "$ref" || echo "$slug" > "$tmp/$slug.fail") &
        pids+=("$!")
        # Spread dashboard reads across the cycle on the shared HDD.
        sleep 2
    done <apps.tsv
    for pid in "${pids[@]}"; do wait "$pid"; done
else
    echo login > "$tmp/login.fail"
fi
shopt -s nullglob
fails=("$tmp"/*.fail)
if (( ${#fails[@]} )); then
    cat "${fails[@]}" > "$tmp/result"
else
    echo OK > "$tmp/result"
fi
{
    printf '%s result=%s\n' "$(date -u +%FT%TZ)" "$(paste -sd, "$tmp/result")"
    while read -r slug ref; do
        if [[ -f $tmp/$slug.http ]]; then cat "$tmp/$slug.http"; else echo "$slug skipped"; fi
    done <apps.tsv
} > "$tmp/http"
mv "$tmp/http" warm.http
mv "$tmp/result" warm.result
[[ $(<warm.result) == OK ]]
