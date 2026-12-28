#!/usr/bin/env bash
# The tour: every use has its page, for strangers and inside the app, with its pictures.
. "$(dirname "$0")/lib.sh"
post "$A" /register "name=Tour" "email=tour-$TS@example.com" "password=password123" >/dev/null
r=$(curl -s -o "$D/body" -w '%{http_code}' "$B/tour"); [[ $r == 200 ]] && shows 'What do you want to use it for?' && ok "for strangers" || bad "tour" "$r"
uses=$(grep -oE '/tour/[a-z]+' "$D/body" | sort -u); [[ $(wc -l <<<"$uses") -ge 8 ]] && ok "$(wc -l <<<"$uses" | tr -d ' ') uses" || bad "uses" "$uses"
pics=; for u in $uses; do r=$(curl -s -o "$D/body" -w '%{http_code}' "$B$u"); [[ $r == 200 ]] && has 'rel="canonical"' && ! has 'href="/roadmap/new' || bad "$u" "$r"; pics+=$(grep -oE '/tour/[a-z-]+\.webp' "$D/body")$'\n'; done
n=0; for p in $(sort -u <<<"$pics"); do [[ $(curl -s -o /dev/null -w '%{http_code}' "$B$p") == 200 ]] && n=$((n+1)) || bad "picture $p" ""; done; [[ $n -ge 20 ]] && ok "all $n pictures are there" || bad "pictures" "$n"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/tour/nonsense"); [[ $r == 404 ]] && ok "no such use" || bad "404" "$r"
r=$(get "$A" /tour/trip); [[ $r == 303*/guide/trip ]] && ok "signed in: inside the app" || bad "redirect" "$r"
r=$(get "$A" /tour); [[ $r == 303*/today\?tour ]] && ok "signed in, /tour shows you around" || bad "/tour" "$r"
frame() { curl -s -G --data-urlencode "url=$1" "$B/frame"; }
[[ $(frame "$B/tour")$(frame 'file:///etc/passwd')$(frame 'nonsense') == '{"ok":false}{"ok":false}{"ok":false}' ]] && ok "the reader asks only other web sites" || bad "/frame" ""
[[ $(curl -s -o /dev/null -w '%{http_code}' "$B/frame/page?url=https://example.com") == 401 ]] && ok "pages are fetched only for somebody signed in" || bad "/frame/page" ""
r=$(curl -s -b "$A" -G --data-urlencode "url=$B/login" "$B/frame/page")$(curl -s -b "$A" -G --data-urlencode "url=file:///etc/passwd" "$B/frame/page"); [[ $r == '{"page":null}{"page":null}' ]] && ok "and only from other web sites" || bad "/frame/page target" "${r:0:200}"
dead=0; for u in $uses; do get "$A" "/guide/${u#/tour/}" >/dev/null; for l in $(grep -oE 'data-tour-go[^>]*' "$D/body" | grep -oE 'href="[^"]+' | cut -c7- | sed 's/&amp;/\&/g'); do r=$(get "$A" "$l"); [[ $r == 200* ]] || { bad "$u leads to $l" "$r"; dead=1; }; get "$A" "/guide/${u#/tour/}" >/dev/null; done; done; [[ $dead == 0 ]] && ok "every button leads somewhere" || true
curl -s "$B/sitemap.xml" -o "$D/body"; has '/tour/learn<' && has 'explore?about=travel<' && ok "in the sitemap" || bad "sitemap" ""
summary
