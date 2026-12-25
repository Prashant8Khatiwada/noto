#!/usr/bin/env bash
# Publishing a roadmap: only what was chosen is public, as a frozen copy, until taken back.
. "$(dirname "$0")/lib.sh"

EA="pub-$TS@example.com"
post "$A" /register "name=Realname Surname" "email=$EA" "password=password123" >/dev/null
post "$Bj" /register "name=Pub B" "email=pub-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='$EA'")
UB=$(q "select id from \"User\" where email='pub-b-$TS@example.com'")
post "$A" '/projects?/create' "title=Way $TS" "kind=PROJECT" >/dev/null
P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='Way $TS'")
add() { act "$A" '/items?/capture' "text=$1" "threadId=$P" >/dev/null; }
upload() { curl -s -b "$1" -H "Origin: $B" -F "file=@$D/p.png;type=image/png" "$B/files" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p'; }
printf 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' | base64 -d >"$D/p.png"
F1=$(upload "$A"); F2=$(upload "$A"); F3=$(upload "$Bj")
add '[] Week 1: Basics @2031-05-04
  Secret step'
add '[] Week 2: Hidden stop'
add "# Good sites +resources
https://sites.example ![pic](/files/$F1)"
add "Timeline secret ![pic](/files/$F2)"
item() { q "select id from \"Item\" where \"userId\"='$UA' and body like '%$1%' limit 1"; }
I1=$(item 'Basics'); I2=$(item 'Hidden stop'); N1=$(item 'Good sites')
for i in $I1 $I2; do act "$A" '/items?/road' "id=$i" "on=1" >/dev/null; done
choices() { # title, note, more notes
	echo "{\"title\":\"$1\",\"author\":\"Pen Name\",\"intro\":\"Hello **reader** /files/$F3\",\"dates\":false,\"stops\":[{\"id\":\"$I1\",\"on\":true,\"steps\":false,\"note\":\"$2\"},{\"id\":\"$I2\",\"on\":false,\"steps\":true,\"note\":\"not this\"}],\"notes\":[\"$N1\"],\"decisions\":[]}"
}
anon() { curl -s -o "$D/body" -w '%{http_code}' "$B$1"; }
SAVE="/roadmap/publish?/save&project=$P"
stamp() { get "$A" "/r/preview/$P" >/dev/null; sed -n 's/.*name="stamp" value="\([^"]*\)".*/\1/p' "$D/body" | head -1; }

echo "== draft"
r=$(get "$A" "/roadmap/publish?project=$P")
shows 'Hidden stop' && ok "offers what the project holds" || bad "editor" "$r"
r=$(get "$Bj" "/roadmap/publish?project=$P"); [[ $r == 404* ]] && ok "not to others" || bad "cross editor" "$r"
JSON=$(choices "Way out $TS" "Read this first"); r=$(post "$A" "$SAVE" "data=$JSON"); [[ $r == 303*"/r/preview/$P" ]] && ok "saving leads to the preview" || bad "save" "$r"
r=$(act "$Bj" "$SAVE" "data=$JSON"); [[ $r == *'Project not found'* ]] && ok "others can't save one" || bad "cross save" "$r"
r=$(get "$A" "/r/preview/$P"); [[ $r == 200* ]] && shows 'Read this first' && ok "the owner sees it" || bad "preview" "$r"
r=$(get "$Bj" "/r/preview/$P"); [[ $r == 404* ]] && ok "nobody else does" || bad "cross preview" "$r"
r=$(anon "/r/preview/$P"); [[ $r == 303 ]] && ok "signed out: to the login" || bad "anon preview" "$r"
r=$(anon "/r/way-out-$TS"); [[ $r == 404 ]] && ok "a draft is not public" || bad "draft public" "$r"

echo "== public"
ST=$(stamp)
r=$(act "$Bj" "/r/preview/$P?/publish" "stamp=$ST"); [[ $r == *'"status":409'* ]] && ok "others can't publish it" || bad "cross publish" "$r"
JSON=$(choices "Way out $TS" "Second thoughts"); post "$A" "$SAVE" "data=$JSON" >/dev/null
r=$(act "$A" "/r/preview/$P?/publish" "stamp=$ST"); [[ $r == *'"status":409'* ]] && ok "only what you looked at can be published" || bad "stale" "$r"
r=$(post "$A" "/r/preview/$P?/publish" "stamp=$(stamp)"); [[ $r == 303* ]] && ok "publish" || bad "publish" "$r"
r=$(anon "/r/way-out-$TS"); [[ $r == 200 ]] && shows 'Second thoughts' && shows 'Good sites' && shows 'Pen Name' && ok "anyone can read it" || bad "public" "$r"
leak=''; for w in 'Secret step' 'Hidden stop' 'not this' 'Timeline secret' 'Realname' "$EA" "$P" "$I1" "$N1" '2031' 'May 4' 'resources'; do has "$w" && leak="$leak [$w]"; done
[[ -z $leak ]] && ok "nothing that wasn't chosen, no real name, no ids" || bad "LEAK" "$leak"
r=$(anon "/r/way-out-$TS/files/$F1"); [[ $r == 200 ]] && ok "its pictures load" || bad "file" "$r"
r=$(anon "/r/way-out-$TS/files/$F2"); [[ $r == 404 ]] && ok "other files don't" || bad "other file" "$r"
r=$(anon "/r/way-out-$TS/files/$F3"); [[ $r == 404 ]] && ok "nor another user's, even when written on the page" || bad "foreign file" "$r"

[[ $(curl -s "$B/r/way-out-$TS" | grep -c "og:image\" content=\"http[^\"]*/r/way-out-$TS/picture.png") -ge 1 ]] && ok "a link to it has a picture" || bad "og image" ""
curl -s "$B/r/way-out-$TS" > "$D/body"; r=$(perl -0ne 'print $1 if /<script type="application\/ld\+json">(.*?)<\/script>/s' "$D/body" | node -pe 'const g=JSON.parse(require("fs").readFileSync(0))["@graph"][0]; [g["@type"],g.author.name,!isNaN(Date.parse(g.datePublished))].join()' 2>&1)
[[ $r == 'Article,Pen Name,true' ]] && has "rel=\"canonical\" href=\"$B/r/way-out-$TS\"" && ok "search engines read what it is and by whom" || bad "json-ld" "$r"
curl -s -D "$D/ph" -o "$D/road.png" "$B/r/way-out-$TS/picture.png"; [[ $(head -c 4 "$D/road.png" | xxd -p) == 89504e47 && $(wc -c <"$D/road.png") -gt 15000 ]] && ok "which is a drawn PNG" || bad "picture" "$(head -1 "$D/ph")"
E=$(tr -d '\r' <"$D/ph" | sed -n 's/^etag: //Ip'); [[ $(curl -s -o /dev/null -w '%{http_code}' -H "if-none-match: $E" "$B/r/way-out-$TS/picture.png") == 304 ]] && ok "sent once" || bad "etag" "$E"
[[ $(curl -s -o /dev/null -w '%{http_code}' "$B/r/nope-$TS/picture.png") == 404 ]] && ok "only of what is public" || bad "no picture" ""

echo "== a reader's own copy"
ADD="/roadmap/add?from=way-out-$TS"
r=$(anon "$ADD"); [[ $r == 303 ]] && ok "adding needs an account" || bad "anon add" "$r"
r=$(get "$Bj" "$ADD"); [[ $r == 200* ]] && shows 'Add it to your roadmaps' && ok "the page to add it" || bad "add page" "$r"
r=$(get "$Bj" "/roadmap/add?from=nope-$TS"); [[ $r == 404* ]] && ok "only what is public" || bad "add nothing" "$r"
r=$(act "$Bj" "$ADD" "title=Mine" "threadId=$P" 'ticked=[]'); [[ $r == *'Project not found'* ]] && ok "not into someone else's project" || bad "cross add" "$r"
r=$(post "$Bj" "$ADD" "title=Mine $TS" "threadId=" 'ticked=["zzz"]'); R=$(q "select r.id from \"Roadmap\" r join \"Thread\" t on t.id=r.\"threadId\" where r.\"userId\"='$UB' and t.title='Mine $TS'")
[[ $r == 303*"/roadmap/$R" && -n $R ]] && ok "added" || bad "add" "$r"
c=$(q "select \"fromSlug\"||'|'||\"fromAuthor\" from \"Roadmap\" where id='$R'"); [[ $c == "way-out-$TS|Pen Name" ]] && ok "it knows where it's from" || bad "credit" "$c"
n=$(q "select string_agg(title||' '||note,' ') from \"RoadNode\" where \"roadmapId\"='$R'")
[[ $n == *'Second thoughts'* && $n != *'Hidden stop'* && $n != *'Secret step'* ]] && ok "only what was public is in it" || bad "copy LEAK" "$n"
f=$(echo "$n" | grep -o '/files/[0-9a-f-]*' | head -1)
[[ -n $f && $n != *"$F1"* && $(get "$Bj" "$f") == 200* ]] && ok "with its own copy of the picture" || bad "copied file" "$f"
get "$Bj" "/r/way-out-$TS" >/dev/null; shows 'Open my copy' && ok "the page says they have it" || bad "has copy" ""
get "$A" "/r/way-out-$TS" >/dev/null; shows 'Edit this page' && ok "its author can edit from there" || bad "author" ""
r=$(post "$D/n.jar" "/register?next=%2Froadmap%2Fadd%3Ffrom%3Dway-out-$TS" "name=N" "email=pub-n-$TS@example.com" "password=password123"); [[ $r == *"/roadmap/add?from=way-out-$TS" ]] && ok "a new account goes on to adding it" || bad "next" "$r"
r=$(post "$D/m.jar" "/login?next=%2F%2Fevil.example" "email=pub-n-$TS@example.com" "password=password123"); [[ $r == *"/today" ]] && ok "next never leads elsewhere" || bad "open redirect" "$r"

echo "== later"
get "$A" "/roadmap/publish?project=$P" >/dev/null; shows 'This is what readers get' && ok "nothing to publish" || bad "nothing" ""
q "update \"RoadNode\" set title='Changed in private' where id=(select \"nodeId\" from \"Item\" where id='$I1')" >/dev/null
get "$A" "/roadmap/publish?project=$P" >/dev/null; shows 'Publish changes' && ok "the project moved on: its owner is told" || bad "moved on" ""
JSON=$(choices "New name" "Third thoughts"); post "$A" "$SAVE" "data=$JSON" >/dev/null
anon "/r/way-out-$TS" >/dev/null; shows 'Second thoughts' && ! shows 'Third thoughts' && ! shows 'Changed in private' && ok "later edits stay private" || bad "frozen" ""
get "$A" "/roadmap/publish?project=$P" >/dev/null; shows 'published' && ok "and the owner is told" || bad "told" ""
post "$A" "/r/preview/$P?/publish" "stamp=$(stamp)" >/dev/null
r=$(anon "/r/way-out-$TS"); [[ $r == 200 ]] && shows 'Third thoughts' && ok "published again at the same address" || bad "again" "$r"
r=$(act "$Bj" "/roadmap/publish?/unpublish&project=$P" "x=1"); [[ $r == *'"status":404'* && $(anon "/r/way-out-$TS") == 200 ]] && ok "others can't take it down" || bad "cross unpublish" "$r"
act "$A" "/roadmap/publish?/unpublish&project=$P" "x=1" >/dev/null
[[ $(anon "/r/way-out-$TS") == 404 && $(anon "/r/way-out-$TS/files/$F1") == 404 ]] && ok "unpublished: page and files gone at once" || bad "unpublish" ""
get "$A" "/roadmap/publish?project=$P" >/dev/null; shows 'Third thoughts' && ok "what was written is kept" || bad "kept" ""

[[ $(q "select count(*) from \"RoadNode\" where \"roadmapId\"='$R'") -gt 0 && $(get "$Bj" "$f") == 200* ]] && ok "copies stay" || bad "copy gone" ""
r=$(act "$A" "/roadmap/publish?/publish&project=$P" "data=$JSON" "seen=other"); [[ $r == *'changed in the meantime'* && $(anon "/r/way-out-$TS") == 404 ]] && ok "publishing from the editor: only what was on the screen" || bad "seen" "$r"

echo "== checks"
JSON=$(choices "" "x"); r=$(act "$A" "$SAVE" "data=$JSON"); [[ $r == *'Give it a title'* ]] && ok "needs a title" || bad "title" "$r"
r=$(act "$A" "$SAVE" "data=junk"); [[ $r == *'"status":400'* ]] && ok "junk is refused" || bad "junk" "$r"

summary
