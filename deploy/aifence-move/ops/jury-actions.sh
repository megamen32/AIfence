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
import sys,re
s=BeautifulSoup(sys.stdin.buffer.read(),"html.parser")
print(sys.argv[1],[(a.get_text(strip=True)[:20],a["href"][:120]) for a in s.select("a[href]")][:12])
print("forms",[(f.get("action"),f.get("method"),[(v.name,v.get("name")) for v in f.select("[name]")][:10]) for f in s.select("form")][:6])
print("resources", [v.get("src","")[:120] for v in s.select("script[src]")][:12])
print("routes",sorted(set(re.findall(r"/api/[A-Za-z0-9_/-]+",str(s))))[:50])
' "$slug" >"$tmp/$slug.text") &
done <apps.tsv
wait
cat "$tmp"/*.text
