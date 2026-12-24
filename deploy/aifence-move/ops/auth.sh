# Source from warm.sh or health.sh, in the private ops directory.
domain=move.aifence.bezrabotnyi.com
curl_route=()
login() {
    jq -Rs '{email:"demo@aikuznica.ru",password:rtrimstr("\n")}' < ../secrets/panel-keeper |
        curl "${curl_route[@]}" -fsS --max-time 12 -c "$tmp/cookies" -H 'Content-Type: application/json' \
             --data-binary @- "https://$domain/auth/login" |
        jq -er '(.accessToken // .access_token) | select(type=="string" and length>0) | "Authorization: Bearer " + .' > "$tmp/header"
}
