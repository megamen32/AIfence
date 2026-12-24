#!/bin/bash
set -eu
cd "$(dirname "$0")"
umask 077
source auth.sh
curl_route=(--resolve '*:443:192.168.2.100')
tmp=$(mktemp -d ./jury.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
login
while read -r slug ref; do
 (curl -fsS "${curl_route[@]}" -b "$tmp/cookies" -H @"$tmp/header" --max-time 45 "https://$slug.$domain/" | python3 -c '
from bs4 import BeautifulSoup
import sys
s=BeautifulSoup(sys.stdin.buffer.read(),"html.parser")
for t in s(["script","style","noscript"]): t.decompose()
print(sys.argv[1], " ".join(s.stripped_strings)[:2000])
print("links",[(a.get_text(strip=True)[:35],a.get("href","").split("?")[0][:85]) for a in s.select("a[href]")][:16])
' "$slug" >"$tmp/$slug.text") &
done <apps.tsv
wait
cat "$tmp"/*.text
