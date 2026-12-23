#!/usr/bin/env bash
# Roadmap, the next step as something to tick, and Open loops by project.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Road A" "email=road-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Road B" "email=road-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='road-$TS@example.com'")
UB=$(q "select id from \"User\" where email='road-b-$TS@example.com'")

echo "== loose to-dos"
for t in 'First stop' 'Second stop' 'Third stop'; do act "$A" '/items?/capture' "text=[] $t" >/dev/null; done
act "$A" '/items?/capture' "text=? Which way" >/dev/null
q "insert into \"Item\"(id,\"userId\",type,body,\"updatedAt\") values (gen_random_uuid(),'$UA','NOTE','A sticky one',now())" >/dev/null
r=$(get "$A" '/roadmap?project=none'); [[ $r == 200* ]] && shows 'First stop' && shows "don't lead anywhere yet" && ok "a road without a project" || bad "loose" "$r"
r=$(get "$Bj" '/roadmap'); [[ $r == 200* ]] && ! has 'First stop' && ok "only your own" || bad "leak" "$r"

echo "== gather"
r=$(act "$A" '/roadmap?/gather' "target=new" "title="); [[ $r == *'Give the project a name'* ]] && ok "a new project needs a name" || bad "name" "$r"
r=$(post "$A" '/roadmap?/gather' "target=new" "title=The Trip")
P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='The Trip'")
[[ $r == 303*"/roadmap?project=$P" ]] && ok "goes to the new road" || bad "gather" "$r"
r=$(q "select count(*) filter (where \"threadId\"='$P')||'|'||count(*) filter (where \"threadId\" is null and type='NOTE') from \"Item\" where \"userId\"='$UA'")
[[ $r == '4|1' ]] && ok "to-dos and questions moved, sticky notes left alone" || bad "moved" "$r"
act "$Bj" '/items?/capture' "text=[] Not yours" >/dev/null
r=$(act "$Bj" '/roadmap?/gather' "target=$P"); [[ $r == *'the project is gone'* && $(q "select count(*) from \"Item\" where \"userId\"='$UB' and \"threadId\" is null") == 1 ]] && ok "not into another user's project" || bad "cross-user" "$r"

echo "== roads"
r=$(get "$A" "/roadmap?project=$P"); [[ $r == 200* ]] && shows 'The Trip' && shows 'Second stop' && shows 'Which way' && ok "stops, goal and question" || bad "road" "$r"
SLUG=$(q "select slug from \"Thread\" where id='$P'")
r=$(get "$A" "/projects/$SLUG?view=roadmap"); [[ $r == 200* ]] && shows 'Third stop' && ok "as a project tab" || bad "tab" "$r"
get "$A" /today >/dev/null; ! shows 'Next on your roadmap' && ok "not repeated when it is on today's list" || bad "repeated" ""
q "update \"Item\" set day=null where \"threadId\"='$P'" >/dev/null
get "$A" /today >/dev/null; shows 'Next on your roadmap' && ok "Today shows the next stop" || bad "today" ""

echo "== next step"
get "$A" "/projects/$SLUG" >/dev/null; shows 'Next on your roadmap. Click to use it.' && ok "the next stop is suggested" || bad "suggestion" ""
post "$A" "/projects/$SLUG?/setNextStep" "nextStep=First stop" >/dev/null
r=$(post "$Bj" "/projects/$SLUG?/finishNextStep" "x=1"); [[ $r == 404* ]] && ok "another user can't finish it" || bad "cross-user" "$r"
post "$A" "/projects/$SLUG?/finishNextStep" "x=1" >/dev/null
r=$(q "select coalesce(t.\"nextStep\",'-')||'|'||(select string_agg(status::text,',') from \"Item\" where \"threadId\"=t.id and body='First stop') from \"Thread\" t where id='$P'")
[[ $r == '-|DONE' ]] && ok "done: the step is cleared, its to-do ticked, no second one" || bad "finish" "$r"
post "$A" "/projects/$SLUG?/setNextStep" "nextStep=Pack a bag" >/dev/null
post "$A" "/projects/$SLUG?/finishNextStep" "x=1" >/dev/null
[[ $(q "select status from \"Item\" where \"threadId\"='$P' and body='Pack a bag'") == DONE ]] && ok "a step that was no to-do is recorded as done" || bad "record" ""

echo "== open loops by project"
act "$A" '/items?/capture' "text=[] Elsewhere entirely" >/dev/null
get "$A" "/open-loops?project=$P" >/dev/null; shows 'Second stop' && ! shows 'Elsewhere entirely' && ok "one project" || bad "project filter" ""
get "$A" "/open-loops?project=none" >/dev/null; shows 'Elsewhere entirely' && ! shows 'Second stop' && ok "no project" || bad "none filter" ""
r=$(get "$A" "/open-loops?project=junk"); [[ $r == 200* ]] && shows 'Second stop' && ok "junk is ignored" || bad "junk" "$r"


summary
