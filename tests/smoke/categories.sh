#!/usr/bin/env bash
# Categories: on projects, their roadmaps, what's published, and what's copied.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Cat A" "email=cat-a-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Cat B" "email=cat-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='cat-a-$TS@example.com'"); UB=$(q "select id from \"User\" where email='cat-b-$TS@example.com'")
of() { q "select category from \"Thread\" where \"userId\"='$1' and title='$2'"; }
Q="c$TS"

echo "== projects"
post "$A" '/projects?/create' "title=Trip $Q" "category=travel" >/dev/null; [[ $(of "$UA" "Trip $Q") == travel ]] && ok "made with one" || bad "create" ""
post "$A" '/projects?/create' "title=Plain $Q" >/dev/null; [[ -z $(of "$UA" "Plain $Q") ]] && ok "or without" || bad "none" ""
r=$(act "$A" '/projects?/create' "title=Odd $Q" "category=nonsense"); [[ $r == *'"status":400'* && $(q "select count(*) from \"Thread\" where title='Odd $Q'") == 0 ]] && ok "only those there are" || bad "unknown" "$r"
SL=$(q "select slug from \"Thread\" where \"userId\"='$UA' and title='Plain $Q'")
post "$A" "/projects/$SL?/edit" "title=Plain $Q" "description=" "category=home" >/dev/null; [[ $(of "$UA" "Plain $Q") == home ]] && ok "changed" || bad "edit" ""
post "$A" "/projects/$SL?/edit" "title=Plain $Q" "description=x" >/dev/null; [[ $(of "$UA" "Plain $Q") == home ]] && ok "left out: stays" || bad "lost" ""
get "$A" "/projects?about=travel" >/dev/null; shows "Trip $Q" && ! shows ">Plain $Q" && ok "the list by category" || bad "filter" ""
r=$(get "$A" "/projects?about=%27%00"); [[ $r == 200* ]] && ok "odd address" || bad "odd" "$r"

echo "== roadmaps"
draw() { printf '{"title":"%s","description":"","category":"%s","threadId":"","version":"","seen":[],"lines":[{"level":0,"title":"One","note":""}]}' "$1" "$2"; }
post "$A" '/roadmap/new?/save' "data=$(draw "Road $Q" health)" >/dev/null; [[ $(of "$UA" "Road $Q") == health ]] && ok "drawn with one" || bad "road" ""
r=$(act "$A" '/roadmap/new?/save' "data=$(draw "Bad $Q" nope)"); [[ $r == *'"status":400'* ]] && ok "only those there are" || bad "road unknown" "$r"
get "$A" "/roadmap?about=health" >/dev/null; shows "Road $Q" && ok "the list by category" || bad "road filter" ""

echo "== published"
P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='Road $Q'"); I=$(q "select id from \"Item\" where \"threadId\"='$P'")
post "$A" "/roadmap/publish?/save&project=$P" "data={\"title\":\"Road $Q\",\"author\":\"Pen\",\"intro\":\"\",\"category\":\"health\",\"dates\":false,\"stops\":[{\"id\":\"$I\",\"on\":true,\"steps\":true,\"note\":null}],\"notes\":[],\"decisions\":[],\"listed\":true}" >/dev/null
get "$A" "/r/preview/$P" >/dev/null
post "$A" "/r/preview/$P?/publish" "stamp=$(sed -n 's/.*name="stamp" value="\([^"]*\)".*/\1/p' "$D/body" | head -1)" >/dev/null
S=$(q "select slug from \"PublishedRoad\" where \"threadId\"='$P'")
curl -s "$B/explore?about=health&q=$Q" -o "$D/body"; shows "Road $Q" && shows 'Health &amp; sport' && ok "found by category" || bad "explore" ""
curl -s "$B/explore?about=travel&q=$Q" -o "$D/body"; ! has "/r/$S" && ok "and not under another" || bad "wrong category" ""
curl -s "$B/r/$S" -o "$D/body"; has 'explore?about=health' && ok "its page leads to more like it" || bad "article" ""
post "$Bj" "/roadmap/add?from=$S" "title=Copy $Q" "threadId=" 'ticked=[]' >/dev/null; [[ $(of "$UB" "Copy $Q") == health ]] && ok "a copy keeps it" || bad "copy" ""

echo "== Explore's place"
r=$(get "$A" "/roadmap/explore?q=x"); [[ $r == 308*'/discover?q=x' ]] && ok "the old address leads there" || bad "old address" "$r"
get "$A" /today >/dev/null; has '/discover"' && ok "in the main menu" || bad "menu" ""
summary
