#!/usr/bin/env bash
# Roadmap, the next step as something to tick, and Open loops by project.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Road A" "email=road-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Road B" "email=road-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='road-$TS@example.com'")
UB=$(q "select id from \"User\" where email='road-b-$TS@example.com'")

echo "== making one"
for t in 'First stop' 'Second stop' 'Third stop'; do act "$A" '/items?/capture' "text=[] $t @someday" >/dev/null; done
act "$A" '/items?/capture' "text=? Which way" >/dev/null
q "insert into \"Item\"(id,\"userId\",type,body,\"updatedAt\") values (gen_random_uuid(),'$UA','NOTE','A sticky one',now())" >/dev/null
item() { q "select id from \"Item\" where \"userId\"='$UA' and body like '$1%'"; }
I1=$(item 'First stop'); I2=$(item 'Second stop'); I3=$(item 'Third stop')
r=$(get "$A" /roadmap); [[ $r == 200* ]] && shows 'No roadmap yet' && ok "none until you make one" || bad "none" "$r"
r=$(get "$A" /roadmap/edit); [[ $r == 200* ]] && shows 'Second stop' && ok "the editor offers your to-dos" || bad "editor" "$r"
r=$(get "$Bj" /roadmap/edit); [[ $r == 200* ]] && ! has 'Second stop' && ok "only your own" || bad "leak" "$r"
# (made in a variable of its own first: old bash trips over quotes inside quotes)
road() { echo "{\"target\":\"$1\",\"title\":\"$2\",\"stops\":$3,\"questions\":$4,\"notes\":false}"; }
ROAD=$(road new '' "[{\"id\":\"$I1\",\"text\":\"x\"}]" false); r=$(act "$A" '/roadmap/edit?/save' "data=$ROAD"); [[ $r == *'Say where it leads'* ]] && ok "a new one needs a goal" || bad "goal" "$r"
ROAD=$(road new 'Empty' '[]' false); r=$(act "$A" '/roadmap/edit?/save' "data=$ROAD"); [[ $r == *'at least one stop'* ]] && ok "and a stop" || bad "stop" "$r"
ROAD=$(road new 'The Trip' "[{\"id\":\"$I2\",\"text\":\"x\"},{\"text\":\"Brand new +fun\"},{\"id\":\"$I1\",\"text\":\"x\"}]" true); r=$(post "$A" '/roadmap/edit?/save' "data=$ROAD")
P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='The Trip'")
[[ $r == 303*"/roadmap?project=$P" ]] && ok "goes to the new road" || bad "save" "$r"
r=$(q "select string_agg(split_part(body,' ',1),',' order by stop) from \"Item\" where \"threadId\"='$P' and stop is not null")
[[ $r == 'Second,Brand,First' ]] && ok "in the order given, new ones written" || bad "order" "$r"
r=$(q "select (select \"threadId\" is null and stop is null from \"Item\" where id='$I3')||'|'||(select count(*) from \"Item\" where \"userId\"='$UA' and \"threadId\" is null and type='NOTE')||'|'||(select count(*) from \"Item\" where \"threadId\"='$P' and type='LOOP')")
[[ $r == 'true|1|1' ]] && ok "what was left out stays put; questions came along because asked" || bad "left out" "$r"

echo "== not yours"
act "$Bj" '/items?/capture' "text=[] Not yours" >/dev/null
IB=$(q "select id from \"Item\" where \"userId\"='$UB'")
ROAD=$(road "$P" '' '[]' false); r=$(act "$Bj" '/roadmap/edit?/save' "data=$ROAD"); [[ $r == *'Something changed'* ]] && ok "not another user's project" || bad "cross project" "$r"
ROAD=$(road "$P" '' "[{\"id\":\"$IB\",\"text\":\"x\"}]" false); r=$(act "$A" '/roadmap/edit?/save' "data=$ROAD"); [[ $r == *'Something changed'* && $(q "select \"threadId\" is null from \"Item\" where id='$IB'") == t ]] && ok "nor another user's to-do" || bad "cross item" "$r"
r=$(q "select count(*) from \"Item\" where \"threadId\"='$P' and stop is not null"); [[ $r == 3 ]] && ok "a refused save changes nothing" || bad "refused" "$r"

echo "== on and off"
act "$A" '/items?/road' "id=$I1" "on=0" >/dev/null; [[ $(q "select stop is null from \"Item\" where id='$I1'") == t ]] && ok "taken off, still a to-do" || bad "off" ""
r=$(act "$Bj" '/items?/road' "id=$I1" "on=1"); [[ $r == *'not found'* ]] && ok "another user can't" || bad "cross road" "$r"
act "$A" '/items?/road' "id=$I1" "on=1" >/dev/null; [[ $(q "select stop from \"Item\" where id='$I1'") == 2 ]] && ok "put back at the end" || bad "on" ""
act "$A" '/items?/file' "id=$I1" "threadId=" >/dev/null; [[ $(q "select stop is null from \"Item\" where id='$I1'") == t ]] && ok "leaving the project leaves its road" || bad "file" ""
act "$A" '/items?/file' "id=$I1" "threadId=$P" >/dev/null; act "$A" '/items?/road' "id=$I1" "on=1" >/dev/null

echo "== roads"
r=$(get "$A" "/roadmap?project=$P"); [[ $r == 200* ]] && shows 'The Trip' && shows 'Second stop' && shows 'Which way' && ok "stops, goal and question" || bad "road" "$r"
SLUG=$(q "select slug from \"Thread\" where id='$P'")
r=$(get "$A" "/projects/$SLUG"); shows 'Roadmap' && ok "the project has the tab" || bad "tab" "$r"
post "$A" /projects "title=Plain" "kind=PROJECT" >/dev/null
get "$A" /today >/dev/null; shows 'Next on your roadmap' && ok "Today shows the next stop" || bad "today" ""
q "update \"Thread\" set status='PAUSED' where id='$P'" >/dev/null; get "$A" /today >/dev/null
shows 'Next on your roadmap' && bad "paused" "" || ok "but not of a paused project"
q "update \"Thread\" set status='ACTIVE' where id='$P'" >/dev/null

echo "== next step"
get "$A" "/projects/$SLUG" >/dev/null; shows 'Next on your roadmap. Click to use it.' && ok "the next stop is suggested" || bad "suggestion" ""
post "$A" "/projects/$SLUG?/setNextStep" "nextStep=Second stop" >/dev/null
r=$(post "$Bj" "/projects/$SLUG?/finishNextStep" "x=1"); [[ $r == 404* ]] && ok "another user can't finish it" || bad "cross-user" "$r"
post "$A" "/projects/$SLUG?/finishNextStep" "x=1" >/dev/null
r=$(q "select coalesce(t.\"nextStep\",'-')||'|'||(select string_agg(status::text,',') from \"Item\" where \"threadId\"=t.id and body like 'Second stop%') from \"Thread\" t where id='$P'")
[[ $r == '-|DONE' ]] && ok "done: the step is cleared, its to-do ticked, no second one" || bad "finish" "$r"
post "$A" "/projects/$SLUG?/setNextStep" "nextStep=Pack a bag" >/dev/null
post "$A" "/projects/$SLUG?/finishNextStep" "x=1" >/dev/null
[[ $(q "select status from \"Item\" where \"threadId\"='$P' and body='Pack a bag'") == DONE ]] && ok "a step that was no to-do is recorded as done" || bad "record" ""

echo "== open loops by project"
act "$A" '/items?/capture' "text=[] Elsewhere entirely" >/dev/null
get "$A" "/open-loops?project=$P" >/dev/null; shows 'First stop' && ! shows 'Elsewhere entirely' && ok "one project" || bad "project filter" ""
get "$A" "/open-loops?project=none" >/dev/null; shows 'Elsewhere entirely' && ! shows 'First stop' && ok "no project" || bad "none filter" ""
r=$(get "$A" "/open-loops?project=junk"); [[ $r == 200* ]] && shows 'First stop' && ok "junk is ignored" || bad "junk" "$r"


summary
