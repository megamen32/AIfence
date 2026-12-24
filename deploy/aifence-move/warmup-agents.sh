#!/usr/bin/env bash
set -eu
umask 077
domain=move.aifence.bezrabotnyi.com
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export tmp domain

# Supply the demo password via stdin, or enter it at the hidden prompt.
if [[ -t 0 ]]; then
    read -rsp 'Demo password: ' password
    echo >&2
else
    IFS= read -r password || [[ -n $password ]]
fi
set -o pipefail
printf %s "$password" | jq -Rs '{email:"demo@aikuznica.ru",password:.}' |
    curl -fsS --max-time 20 -c "$tmp/login" -H 'Content-Type: application/json' --data-binary @- "https://$domain/auth/login" |
    jq -er '(.accessToken // .access_token) | select(type=="string" and length>0) | "Authorization: Bearer " + .' >"$tmp/auth-header"
unset password

warm() {
    local slug=$1 id=$2 host="$1.$domain" jar="$tmp/$1" state status nonce callback
    cp "$tmp/login" "$jar" || return 1
    local -a request=(curl -sS --max-time 45 -b "$jar" -c "$jar")
    while true; do
        state=$(docker inspect -f '{{.State.Status}}' "airlock-agent-$id" 2>/dev/null)
        if [[ $state == exited ]]; then docker start "airlock-agent-$id" >/dev/null || return 1; fi
        # An unauthenticated HTML request returns a relay stub with status 200.
        # Only accept 200 on the regular request, which returns 401 for the stub.
        status=$("${request[@]}" -o /dev/null -w '%{http_code}' "https://$host/")
        printf '%s\n' "$status" > "$tmp/$slug.status"
        if [[ $status == 200 ]] && [[ $(docker inspect -f '{{.State.Running}}' "airlock-agent-$id" 2>/dev/null) == true ]]; then
            echo "$slug HTTP 200"
            return 0
        fi
        if [[ $status == 401 ]]; then
            "${request[@]}" -H 'Accept: text/html' -o /dev/null "https://$host/"
            nonce=$(awk -v host="$host" '$1=="#HttpOnly_"host && $6~/relay_nonce$/ {print $7}' "$jar")
            if [[ -n $nonce ]]; then
                callback=$(printf %s "$nonce" | jq -Rs --arg url "https://$host/" '{returnUrl:$url,nonce:.}' |
                    "${request[@]}" -f -H @"$tmp/auth-header" -H "Origin: https://$domain" -H 'Content-Type: application/json' --data-binary @- "https://$domain/auth/relay-code" |
                    jq -er '.callbackUrl // .callback_url')
                if [[ $callback == "https://$host/__air/callback?"* && $callback != *[\"\\[:space:]]* ]]; then
                    printf 'url = "%s"\n' "$callback" | "${request[@]}" -o /dev/null -K -
                fi
            fi
        fi
        sleep 2
    done
}
export -f warm
failed=0
while read -r slug id; do
    timeout 90 bash -c 'warm "$@"' _ "$slug" "$id" || {
        echo "$slug failed (last HTTP $(cat "$tmp/$slug.status" 2>/dev/null || echo unknown))" >&2
        failed=1
    }
done <<'APPS'
product-manager 01a5630d-261e-4c41-88a7-15fe5bd4fa2b
market-watch 8702e3ad-c528-45af-8172-00e3be59ae7f
web-scraper cdd2224a-e2e8-4be8-a325-49fe7fa37be7
metrika-analyst 6e985f49-ae84-4f6d-b345-edb4ea0d95cf
google-trends 865ff815-30fb-4a03-983e-300501230909
wordstat 31d1d3e9-2488-47ca-ab01-ddd50afe8882
competitor-research 03dc1bb2-869e-4783-897f-7c7fbc4b395d
baserow 37aa7358-942e-44c4-acd0-b971e83e0ce9
APPS
exit "$failed"
