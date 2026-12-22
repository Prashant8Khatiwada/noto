#!/usr/bin/env bash
# Capture bar and items: types, #project, @date, steps, status, move, isolation, pages.
. "$(dirname "$0")/lib.sh"
TOMORROW=$(day +1); EARLIER=$(day -3)

echo "== setup"
post "$A" /register "name=Capture A" "email=cap-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Capture B" "email=cap-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='cap-$TS@example.com'")
UB=$(q "select id from \"User\" where email='cap-b-$TS@example.com'")
post "$A" '/projects?/create' "title=Move to Berlin" "kind=PERSONAL" >/dev/null
post "$Bj" '/projects?/create' "title=B secret" "kind=PROJECT" >/dev/null
PA=$(q "select id from \"Thread\" where \"userId\"='$UA'")
PB=$(q "select id from \"Thread\" where \"userId\"='$UB'")
[[ -n $UA && -n $UB && -n $PA && -n $PB ]] && ok "two users, one project each" || bad "setup" "$UA $UB $PA $PB"

echo "== the migration kept the old data"
r=$(q "select (select count(*) from \"Entry\") = (select count(*) from \"Item\" i join \"Entry\" e on e.id=i.id) and (select count(*) from \"OpenLoop\") = (select count(*) from \"Item\" i join \"OpenLoop\" o on o.id=i.id)")
[[ $r == t ]] && ok "every Entry and OpenLoop has an Item with the same id" || bad "migration" "$r"

echo "== capture"
r=$(act "$A" '/items?/capture' "text=Just a thought")
[[ $r == *'"type":"success"'* ]] && ok "plain line saves" || bad "plain capture" "$r"
r=$(q "select type||'|'||coalesce(status::text,'-')||'|'||day||'|'||coalesce(\"threadId\"::text,'none') from \"Item\" where \"userId\"='$UA' and body='Just a thought'")
[[ $r == "NOTE|-|$TODAY|none" ]] && ok "it is a note on today, no project" || bad "note fields" "$r"

before=$(q "select \"lastActivityAt\" from \"Thread\" where id='$PA'")
act "$A" '/items?/capture' "text=[] Book a van #move-to-berlin @tomorrow" >/dev/null
r=$(q "select type||'|'||status||'|'||day||'|'||\"threadId\" from \"Item\" where \"userId\"='$UA' and body='Book a van'")
[[ $r == "TODO|OPEN|$TOMORROW|$PA" ]] && ok "[] #project @tomorrow -> to-do in project, tomorrow" || bad "todo fields" "$r"
after=$(q "select \"lastActivityAt\" from \"Thread\" where id='$PA'")
[[ $after > $before ]] && ok "project marked active" || bad "lastActivityAt" "$before / $after"

act "$A" '/items?/capture' "text=? Are pets allowed" >/dev/null
r=$(q "select type||'|'||status from \"Item\" where \"userId\"='$UA' and body='Are pets allowed'")
[[ $r == "LOOP|OPEN" ]] && ok "? -> open question" || bad "loop" "$r"

act "$A" '/items?/capture' "text=[] Visa documents #move-to-berlin
  passport
  - bank statement
  [ ] photos
Second note on its own line" >/dev/null
PARENT=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Visa documents'")
r=$(q "select string_agg(body||':'||position, ',' order by position) from \"Item\" where \"parentId\"='$PARENT'")
[[ $r == "passport:0,bank statement:1,photos:2" ]] && ok "indented lines -> 3 ordered steps" || bad "steps" "$r"
r=$(q "select count(*) from \"Item\" where \"parentId\"='$PARENT' and \"threadId\"='$PA' and status='OPEN' and type='TODO'")
[[ $r == 3 ]] && ok "steps share the to-do's project" || bad "step project" "$r"
[[ $(q "select type from \"Item\" where \"userId\"='$UA' and body='Second note on its own line'") == NOTE ]] \
  && ok "unindented next line is its own note" || bad "second line" ""

act "$A" '/items?/capture' "text=[] Someday thing @someday" >/dev/null
[[ $(q "select coalesce(day::text,'NULL') from \"Item\" where \"userId\"='$UA' and body='Someday thing'") == NULL ]] \
  && ok "@someday -> no day" || bad "someday" ""

act "$A" '/items?/capture' "text=Filed by page" "threadId=$PA" >/dev/null
[[ $(q "select \"threadId\" from \"Item\" where \"userId\"='$UA' and body='Filed by page'") == "$PA" ]] \
  && ok "line without #tag goes to the page's project" || bad "default project" ""

n0=$(q "select count(*) from \"Item\" where \"userId\"='$UA'")
r=$(act "$A" '/items?/capture' "text=x #nope")
[[ $r == *'"type":"failure"'* && $r == *'No project called #nope'* ]] && ok "unknown #tag refused with a message" || bad "unknown tag" "$r"
r=$(act "$A" '/items?/capture' "text=sneaky" "threadId=$PB")
[[ $r == *'"type":"failure"'* ]] && ok "can't capture into another user's project" || bad "cross-user threadId" "$r"
r=$(act "$A" '/items?/capture' "text=sneaky #b-secret")
[[ $r == *'No project called #b-secret'* ]] && ok "can't #tag another user's project" || bad "cross-user tag" "$r"
r=$(act "$A" '/items?/capture' "text=   ")
[[ $r == *'"type":"failure"'* ]] && ok "empty capture refused" || bad "empty" "$r"
n1=$(q "select count(*) from \"Item\" where \"userId\"='$UA'")
[[ $n0 == "$n1" ]] && ok "refused captures saved nothing" || bad "nothing saved" "$n0 -> $n1"

echo "== status, move, steps"
VAN=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Book a van'")
act "$A" '/items?/status' "id=$VAN" "status=DONE" "resolution=Booked for Sat" >/dev/null
r=$(q "select status||'|'||resolution||'|'||(\"closedAt\" is not null) from \"Item\" where id='$VAN'")
[[ $r == "DONE|Booked for Sat|true" ]] && ok "done with an outcome" || bad "done" "$r"
act "$A" '/items?/status' "id=$VAN" "status=OPEN" >/dev/null
r=$(q "select status||'|'||coalesce(resolution,'-')||'|'||(\"closedAt\" is null) from \"Item\" where id='$VAN'")
[[ $r == "OPEN|-|true" ]] && ok "reopen clears outcome and date" || bad "reopen" "$r"
NOTE=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Just a thought'")
r=$(act "$A" '/items?/status' "id=$NOTE" "status=DONE")
[[ $r == *'"status":404'* ]] && ok "notes can't be marked done" || bad "note status" "$r"
r=$(act "$A" '/items?/status' "id=$VAN" "status=BANANA")
[[ $r == *'"status":400'* ]] && ok "bad status refused" || bad "bad status" "$r"

act "$A" '/items?/move' "id=$PARENT" "day=" >/dev/null
[[ $(q "select count(*) from \"Item\" where (id='$PARENT' or \"parentId\"='$PARENT') and day is null") == 4 ]] \
  && ok "move to someday moves the steps too" || bad "move someday" ""
act "$A" '/items?/move' "id=$PARENT" "day=$TOMORROW" >/dev/null
[[ $(q "select day from \"Item\" where id='$PARENT'") == "$TOMORROW" ]] && ok "move to a date" || bad "move date" ""
r=$(act "$A" '/items?/move' "id=$PARENT" "day=2027-02-30")
[[ $r == *'"status":400'* ]] && ok "impossible date refused" || bad "bad date" "$r"

act "$A" '/items?/addStep' "parentId=$PARENT" "body=translated birth certificate" >/dev/null
[[ $(q "select position from \"Item\" where \"parentId\"='$PARENT' and body='translated birth certificate'") == 3 ]] \
  && ok "add a step at the end" || bad "add step" ""
PETS=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Are pets allowed'")
r=$(act "$A" '/items?/addStep' "parentId=$PETS" "body=x")
[[ $r == *'"status":404'* ]] && ok "questions don't take steps" || bad "loop step" "$r"
STEP=$(q "select id from \"Item\" where \"parentId\"='$PARENT' and position=0")
act "$A" '/items?/status' "id=$STEP" "status=DONE" >/dev/null
[[ $(q "select status from \"Item\" where id='$STEP'") == DONE ]] && ok "tick a step" || bad "tick step" ""

echo "== other users"
for a in "status|id=$VAN|status=DONE" "move|id=$VAN|day=$TODAY" "addStep|parentId=$PARENT|body=evil" "delete|id=$NOTE"; do
  IFS='|' read -r name f1 f2 f3 <<<"$a"
  r=$(act "$Bj" "/items?/$name" "$f1" "$f2" ${f3:+"$f3"})
  [[ $r == *'"status":404'* ]] && ok "B can't $name A's item" || bad "B $name" "$r"
done
[[ $(q "select status from \"Item\" where id='$VAN'") == OPEN && $(q "select count(*) from \"Item\" where id='$NOTE'") == 1 ]] \
  && ok "A's items unchanged" || bad "A changed" ""
r=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -H "Origin: $B" -H "Accept: text/html" --data-urlencode "text=anon" "$B/items?/capture")
[[ $r == "303 $B/login" ]] && ok "logged out capture -> /login" || bad "anon capture" "$r"

echo "== pages"
q "insert into \"Item\" (id,\"userId\",type,status,body,day,\"updatedAt\") values (gen_random_uuid(),'$UA','TODO','OPEN','Left over from earlier','$EARLIER',now())" >/dev/null
get "$A" /open-loops >/dev/null
shows 'From earlier days' && shows 'Coming up' && shows 'Someday' && ok "Open loops grouped by when" || bad "groups" ""
shows 'Visa documents' && shows '1/4 steps' && ok "steps progress shown" || bad "steps progress" ""
! shows 'Just a thought' && ok "notes not in Open loops" || bad "note in loops" "shown"
get "$A" '/open-loops?type=LOOP' >/dev/null
shows 'Are pets allowed' && ! shows 'Book a van' && ok "filter: questions only" || bad "loop filter" ""
act "$A" '/items?/status' "id=$VAN" "status=DONE" >/dev/null
get "$A" '/open-loops?show=DONE' >/dev/null
shows 'Book a van' && ok "done view" || bad "done view" ""
get "$A" '/open-loops?show=banana&type=x' >/dev/null
shows 'From earlier days' && ok "bad filters fall back" || bad "bad filters" ""

open=$(q "select count(*) from \"Item\" where \"userId\"='$UA' and \"parentId\" is null and status='OPEN' and type in ('TODO','LOOP')")
get "$A" /today >/dev/null
text | grep -qE "Open loops $open " && ok "sidebar count = $open open" || bad "sidebar count" "$(text | grep -oE 'Open loops [0-9]+' | head -1)"

get "$A" '/projects/move-to-berlin' >/dev/null
shows 'Visa documents' && shows 'Filed by page' && ok "project page shows its items" || bad "project page" ""
! shows 'Just a thought' && ok "project page hides other items" || bad "project page leak" "shown"
get "$A" /projects >/dev/null
shows '1 open' && shows '1 note' && ok "project card counts" || bad "project counts" "$(text | grep -oE '[0-9]+ open loops?[^A-Z]{0,20}' | head -1)"

act "$A" '/items?/capture' "text=Docs at https://example.com/guide." >/dev/null
get "$A" '/knowledge?q=THOUGHT' >/dev/null
shows 'Just a thought' && ! shows 'Second note' && ok "knowledge search, any case" || bad "search" ""
get "$A" '/knowledge?links=1' >/dev/null
has 'href="https://example.com/guide"' && ! shows 'Just a thought' && ok "links filter, URL clickable without the full stop" || bad "links" ""
get "$Bj" '/knowledge?q=thought' >/dev/null
! shows 'Just a thought' && ok "B can't search A's notes" || bad "search leak" "shown"

act "$A" '/items?/delete' "id=$PARENT" >/dev/null
[[ $(q "select count(*) from \"Item\" where id='$PARENT' or \"parentId\"='$PARENT'") == 0 ]] && ok "delete removes the steps too" || bad "delete cascade" ""

echo "== example project and redirects"
post "$Bj" '/today?/createExample' "go=1" >/dev/null
r=$(q "select count(*) filter (where type='NOTE'), count(*) filter (where type='TODO' and \"parentId\" is null), count(*) filter (where \"parentId\" is not null), count(*) filter (where type='LOOP') from \"Item\" i join \"Thread\" t on t.id=i.\"threadId\" where t.\"userId\"='$UB' and t.slug like 'example%'")
[[ $r == "2|2|3|1" ]] && ok "example: 2 notes, 2 to-dos (one with 3 steps), 1 question" || bad "example" "$r"
for pair in "/tasks /open-loops" "/notes?q=x /knowledge?q=x" "/threads /projects" "/open-loops 200" "/knowledge 200"; do
  set -- $pair
  r=$(get "$A" "$1")
  if [[ $2 == 200 ]]; then [[ $r == 200* ]] && ok "$1 loads" || bad "$1" "$r"
  else [[ $r == "308 $B$2" ]] && ok "$1 -> $2" || bad "$1 redirect" "$r"; fi
done

summary
