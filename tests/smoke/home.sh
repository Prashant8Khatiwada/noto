#!/usr/bin/env bash
# The front page, and what search engines and link previews read.
. "$(dirname "$0")/lib.sh"

r=$(get "$A" /); [[ $r == 200* ]] && shows 'Every plan is a road. Draw yours.' && shows 'Run a half marathon' && ok "a page for strangers, its road drawn already" || bad "home" "$r"
has "property=\"og:image\" content=\"$B/social.png\"" && has 'rel="canonical"' && ok "a link to it shows its picture" || bad "preview" ""
curl -s "$B/" > "$D/body"; ld() { perl -0ne 'print $1 if /<script type="application\/ld\+json">(.*?)<\/script>/s' "$D/body"; }
[[ $(ld | node -pe 'JSON.parse(require("fs").readFileSync(0))["@graph"].map(x=>x["@type"]).join()' 2>/dev/null) == 'WebSite,Organization,WebApplication' ]] && ok "says what it is to search engines" || bad "json-ld" "$(ld | head -c 200)"
curl -s "$B/explore?sort=taken" > "$D/body"; has "rel=\"canonical\" href=\"$B/explore\"" && ! has 'content="noindex' && ok "Explore is one page, however it's sorted" || bad "explore canonical" ""
curl -s "$B/explore?q=anything" > "$D/body"; has 'content="noindex, follow"' && ok "a search isn't a page of its own" || bad "search indexed" ""
for p in login register forgot; do curl -s "$B/$p" > "$D/body"; has 'name="robots" content="noindex"' || bad "$p is indexed" ""; done
for f in social.png keepsake.png icon-512.png icon-maskable-512.png favicon-48x48.png; do [[ $(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$B/$f") == '200 image/png' ]] && ok "$f" || bad "$f" ""; done
r=$(curl -s "$B/robots.txt"); [[ $r == *"Sitemap: $B/sitemap.xml"* ]] && ok "robots.txt" || bad "robots" "$r"

post "$A" /register "name=Hm A" "email=hm-a-$TS@example.com" "password=password123" >/dev/null
r=$(get "$A" /); [[ $r == 303*/today ]] && ok "signed in: on to Today" || bad "signed in" "$r"
U=$(q "select id from \"User\" where email='hm-a-$TS@example.com'")
for s in listed unlisted hidden; do
  T=$(q "insert into \"Thread\" (id,\"userId\",kind,title,slug,\"updatedAt\") values (gen_random_uuid(),'$U','LEARNING','$s','hm-$s-$TS',now()) returning id" | head -1)
  q "insert into \"PublishedRoad\" (id,\"userId\",\"threadId\",slug,choices,draft,live,\"publishedAt\",listed,\"hiddenAt\",\"updatedAt\") values (gen_random_uuid(),'$U','$T','hm-$s-$TS','{}','{}','{}',now(),$([[ $s == unlisted ]] && echo false || echo true),$([[ $s == hidden ]] && echo 'now()' || echo null),now())" >/dev/null
done
r=$(curl -s "$B/sitemap.xml"); [[ $r == *"/r/hm-listed-$TS<"* ]] && ok "roads in Explore are in the sitemap" || bad "sitemap" "$r"
[[ $r != *"hm-unlisted-$TS"* && $r != *"hm-hidden-$TS"* ]] && ok "the others aren't" || bad "SITEMAP LEAK" ""
q "delete from \"PublishedRoad\" where \"userId\"='$U'" >/dev/null; r=$(curl -s "$B/sitemap.xml"); [[ $r != *"hm-listed-$TS"* ]] && ok "taken back: gone" || bad "stale" ""
summary
