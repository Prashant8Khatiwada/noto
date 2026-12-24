#!/usr/bin/env bash
# Explore: roads whose authors want them found, for everyone; and reporting one.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Realname" "email=exp-a-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Exp B" "email=exp-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='exp-a-$TS@example.com'")
anon() { curl -s -o "$D/body" -w '%{http_code}' "$B$1"; }
road() { # title, listed: draws and publishes one
	local d="{\"title\":\"$1\",\"description\":\"\",\"threadId\":\"\",\"version\":\"\",\"seen\":[],\"lines\":[{\"level\":0,\"title\":\"First $1\",\"note\":\"Private page of $1\"}]}"
	post "$A" '/roadmap/new?/save' "data=$d" >/dev/null
	P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='$1'")
	S=$(q "select i.id from \"Item\" i where \"threadId\"='$P'")
	list "$1" "$2"
}
list() {
	post "$A" "/roadmap/publish?/save&project=$P" "data={\"title\":\"$1\",\"author\":\"Pen Name\",\"intro\":\"\",\"dates\":false,\"stops\":[{\"id\":\"$S\",\"on\":true,\"steps\":true,\"note\":\"\"}],\"notes\":[],\"decisions\":[]$2}" >/dev/null
	get "$A" "/r/preview/$P" >/dev/null
	post "$A" "/r/preview/$P?/publish" "stamp=$(sed -n 's/.*name="stamp" value="\([^"]*\)".*/\1/p' "$D/body" | head -1)" >/dev/null
}
Q="x$TS"

echo "== found"
road "Quiet $Q" ''; road "Hidden $Q" ',"listed":false'; HP=$P; HS=$S
road "Older $Q" ',"listed":true'; road "Newer 100% $Q" ',"listed":true'
r=$(anon "/explore?q=$Q"); [[ $r == 200 ]] && shows "Newer 100% $Q" && shows "Older $Q" && shows 'by Pen Name' && ok "for everyone, without an account" || bad "explore" "$r"
! has "Quiet $Q" && ! has "Hidden $Q" && ok "only what its author wants found" || bad "unlisted LEAK" ""
! has 'Private page' && ! has 'Realname' && ! has "$UA" && ! has "$P" && ok "nothing but the name on it" || bad "LEAK" ""
[[ $(pos "Newer 100% $Q") -lt $(pos "Older $Q") ]] && ok "newest first" || bad "order" ""
anon "/explore?q=100%25+$Q" >/dev/null; shows "Newer 100% $Q" && ! shows "Older $Q" && ok "search takes % as it is" || bad "percent" ""
anon "/explore?q=first+older+$Q" >/dev/null; shows "Older $Q" && ok "finds what a stop is called" || bad "stop search" ""
r=$(anon "/explore?q=nothing-$Q"); shows 'No road there yet' && ok "nothing found" || bad "none" "$r"
r=$(anon "/explore?q=%00%27%22&show=-5&sort=odd"); [[ $r == 200 ]] && ok "odd addresses" || bad "odd" "$r"
r=$(get "$Bj" "/explore?q=$Q"); [[ $r == 303*"/roadmap/explore?q=$Q" ]] && ok "signed in: inside the app" || bad "redirect" "$r"
r=$(get "$Bj" "/roadmap/explore?q=$Q"); [[ $r == 200* ]] && shows "Older $Q" && ok "and there it is" || bad "in app" "$r"

echo "== taken along"
OLD="older-$(echo "$Q" | tr A-Z a-z)"
post "$Bj" "/roadmap/add?from=$OLD" "title=Mine" "threadId=" 'ticked=[]' >/dev/null
post "$A" "/roadmap/add?from=$OLD" "title=Own copy" "threadId=" 'ticked=[]' >/dev/null
anon "/explore?q=$Q&sort=taken" >/dev/null; [[ $(pos "Older $Q") -lt $(pos "Newer 100% $Q") ]] && shows 'taken along by 1 person' && ok "counts people, not its author" || bad "taken" ""

echo "== from its menu"
get "$A" "/roadmap/explore?q=$Q" >/dev/null; shows 'by Pen Name, that’s you' && ok "one's own is marked" || bad "own mark" ""
get "$Bj" "/roadmap/explore?q=$Q" >/dev/null; ! shows 'that’s you' && shows 'in your roadmaps' && ! has "$P" && ok "taken along already; whose it is stays unsaid" || bad "copy mark" ""
NP=$(q "select \"threadId\" from \"PublishedRoad\" where \"userId\"='$UA' and live->>'title' like 'Newer%'"); NS=$(q "select slug from \"PublishedRoad\" where \"threadId\"='$NP'")
r=$(act "$Bj" '/roadmap/explore?/unlist' "project=$NP"); [[ $r == *'"status":404'* ]] && ok "only its author takes it out" || bad "FOREIGN UNLIST" "$r"
act "$A" '/roadmap/explore?/unlist' "project=$NP" >/dev/null; anon "/explore?q=$Q" >/dev/null; ! has "Newer 100% $Q" && [[ $(anon "/r/$NS") == 200 ]] && ok "out of Explore, still published" || bad "unlist" ""
[[ $(q "select choices->>'listed' from \"PublishedRoad\" where \"threadId\"='$NP'") == false ]] && ok "and it stays out" || bad "choices" ""

echo "== taking it out"
P=$HP; S=$HS; list "Shown $Q" ',"listed":true'; anon "/explore?q=$Q" >/dev/null; shows "Shown $Q" && ok "switched on later" || bad "on" ""
act "$A" "/roadmap/publish?/unpublish&project=$P" "x=1" >/dev/null; anon "/explore?q=$Q" >/dev/null; ! has "Shown $Q" && ok "unpublished: gone here too" || bad "unpublished" ""

echo "== reporting"
REP="/r/$OLD?/report"
r=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -H "Origin: $B" -H "Accept: text/html" --data-urlencode "reason=Harmful or hateful" "$B$REP"); [[ $r == *"/login"* ]] && ok "needs an account" || bad "anon report" "$r"
r=$(act "$Bj" "$REP" "reason=Because"); [[ $r == *'"status":400'* ]] && ok "one of the reasons" || bad "reason" "$r"
r=$(act "$A" "$REP" "reason=Harmful or hateful"); [[ $r == *'"status":404'* ]] && ok "not one's own" || bad "own" "$r"
for i in 1 2 3; do act "$Bj" "$REP" "reason=Harmful or hateful" >/dev/null; done
n=$(q "select count(*) from \"RoadReport\" r join \"PublishedRoad\" p on p.id=r.\"roadId\" where p.slug='$OLD'"); anon "/explore?q=$Q" >/dev/null; [[ $n == 1 ]] && shows "Older $Q" && ok "one voice each" || bad "votes" "$n"
for i in 1 2; do post "$D/r$i.jar" /register "name=R" "email=exp-r$i-$TS@example.com" "password=password123" >/dev/null; act "$D/r$i.jar" "$REP" "reason=Spam or advertising" >/dev/null; done
anon "/explore?q=$Q" >/dev/null; ! has "Older $Q" && [[ $(anon "/r/$OLD") == 200 ]] && ok "three take it out of Explore; its page stays" || bad "hide" ""
P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='Older $Q'"); S=$(q "select id from \"Item\" where \"threadId\"='$P'"); list "Older $Q" ',"listed":true'; anon "/explore?q=$Q" >/dev/null; ! has "Older $Q" && ok "publishing again doesn't bring it back" || bad "evade" ""
get "$A" "/roadmap/publish?project=$P" >/dev/null; shows 'Several people reported it' && ok "its author is told" || bad "told" ""
summary
