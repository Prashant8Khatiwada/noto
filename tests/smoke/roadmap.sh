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
post "$A" '/projects?/create' "title=The Trip" "kind=PROJECT" >/dev/null; P=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='The Trip'")
act "$A" '/items?/file' "id=$I1" "threadId=$P" >/dev/null; act "$A" '/items?/addStep' "parentId=$I1" "body=Its step" >/dev/null
r=$(get "$A" "/roadmap?project=$P"); [[ $r == 303*"/roadmap/edit?project=$P" ]] && ok "a project without one: a place to draw it" || bad "to draw" "$r"
r=$(get "$A" "/roadmap/edit?project=$P"); [[ $r == 200* ]] && has 'data-stop' && has 'First stop' && shows 'Not on the road yet' && shows 'Second stop' && ok "drawn from its to-dos, with the loose ones to add" || bad "editor" "$r"
r=$(get "$Bj" "/roadmap/edit?project=$P"); [[ $r == 303*/roadmap/new ]] && ok "only your own" || bad "leak" "$r"
get "$Bj" /roadmap/new >/dev/null; ! has 'Second stop' && ok "nor anyone else's to-dos" || bad "leak 2" ""
line() { echo "{\"level\":$1,\"title\":\"$2\",\"note\":\"$3\"$4}"; }
road() { echo "{\"title\":\"$1\",\"description\":\"\",\"threadId\":\"$2\",\"version\":\"$3\",\"lines\":[$4],\"seen\":[$5]}"; }
S1=$(q "select id from \"Item\" where \"parentId\"='$I1'")
L="$(line 0 'Second stop' '' ",\"item\":\"$I2\""),$(line 0 'Brand new' ''),$(line 0 'First stop' '' ",\"item\":\"$I1\""),$(line 1 'Its step' '' ",\"item\":\"$S1\"")"
r=$(act "$Bj" '/roadmap/edit?/save' "data=$(road X "$P" '' "$L")"); [[ $r == *'Project not found'* ]] && ok "not for another user's project" || bad "cross project" "$r"
act "$Bj" '/items?/capture' "text=[] Not yours" >/dev/null; IB=$(q "select id from \"Item\" where \"userId\"='$UB'")
r=$(act "$A" '/roadmap/edit?/save' "data=$(road 'The Trip' "$P" '' "$(line 0 X '' ",\"item\":\"$IB\"")")"); [[ $r == *'changed in the meantime'* && $(q "select \"threadId\" is null and \"nodeId\" is null from \"Item\" where id='$IB'") == t && $(q "select count(*) from \"Roadmap\" where \"threadId\"='$P'") == 0 ]] && ok "nor with another user's to-do; nothing is left behind" || bad "cross item" "$r"
r=$(post "$A" '/roadmap/edit?/save' "data=$(road 'The Trip' "$P" '' "$L")"); R=$(q "select id from \"Roadmap\" where \"threadId\"='$P'")
[[ $r == 303*"/roadmap/$R" && -n $R ]] && ok "drawn" || bad "save" "$r"
order() { q "select string_agg(split_part(i.body,' ',1),',' order by n.position) from \"RoadNode\" n join \"Item\" i on i.\"nodeId\"=n.id where n.\"roadmapId\"='$R' and i.\"threadId\"='$P'$1"; }
r=$(order); [[ $r == 'Second,Brand,First,Its' ]] && ok "the to-dos are its stops, new ones are written, loose ones moved in" || bad "order" "$r"
r=$(q "select (select \"threadId\" is null from \"Item\" where id='$I3')||'|'||(select count(*) from \"Item\" where body='Second stop' and \"userId\"='$UA')||'|'||(select count(*) from \"Item\" where \"threadId\"='$P' and \"fromRoad\")"); [[ $r == 'true|1|1' ]] && ok "nothing twice, nothing else touched" || bad "twice" "$r"
r=$(act "$A" '/roadmap/new?/save' "data=$(road Again "$P" '' "$(line 0 X '')")"); [[ $r == *'has a roadmap already'* ]] && ok "one to a project" || bad "second road" "$r"
r=$(get "$A" "/roadmap/edit?project=$P"); [[ $r == 303*"/roadmap/$R/edit" ]] && ok "editing it opens the drawing" || bad "edit" "$r"

echo "== on and off"
act "$A" '/items?/road' "id=$I1" "on=0" >/dev/null; [[ $(order) == 'Second,Brand' && $(q "select count(*) from \"Item\" where id in ('$I1','$S1') and \"nodeId\" is null") == 2 ]] && ok "taken off, still a to-do" || bad "off" ""
r=$(act "$Bj" '/items?/road' "id=$I1" "on=1"); [[ $r == *'not found'* ]] && ok "another user can't" || bad "cross road" "$r"
act "$A" '/items?/road' "id=$I1" "on=1" >/dev/null; [[ $(order) == 'Second,Brand,First,Its' ]] && ok "put back at the end, with its step" || bad "on" "$(order)"
act "$A" '/items?/addStep' "parentId=$I1" "body=Late step https://late.io" >/dev/null; [[ $(q "select title||' '||url from \"RoadNode\" where \"roadmapId\"='$R' order by position desc limit 1") == 'Late step https://late.io' ]] && ok "a step added in the project is on the road" || bad "late step" ""
BR=$(item 'Brand new'); act "$A" '/items?/status' "id=$BR" "status=DROPPED" "resolution=" >/dev/null; get "$A" "/roadmap/$R" >/dev/null; ! shows 'Brand new' && ok "dropped there, gone here" || bad "dropped" ""
act "$A" '/items?/status' "id=$BR" "status=OPEN" "resolution=" >/dev/null; get "$A" "/roadmap/$R" >/dev/null; shows 'Brand new' && ok "and back again" || bad "reopened" ""
q "update \"RoadNode\" set note='Written on its page' where id=(select \"nodeId\" from \"Item\" where id='$I1')" >/dev/null
act "$A" '/items?/file' "id=$I1" "threadId=" >/dev/null; [[ $(order) == 'Second,Brand' && $(q "select count(*) from \"Item\" where \"threadId\"='$P' and type='NOTE' and body like '%Written on its page%'") == 1 ]] && ok "leaving the project leaves its road; its page is kept as a note" || bad "file" "$(order)"
act "$A" '/items?/file' "id=$I1" "threadId=$P" >/dev/null; act "$A" '/items?/road' "id=$I1" "on=1" >/dev/null
act "$A" '/items?/capture' "text=? Which way" "threadId=$P" >/dev/null

echo "== one name"
SLUG=$(q "select slug from \"Thread\" where id='$P'"); V() { q "select to_char(\"updatedAt\",'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') from \"Roadmap\" where id='$R'"; }
IDS() { q "select string_agg('\"'||id||'\"',',') from \"RoadNode\" where \"roadmapId\"='$R'"; }
N1=$(q "select \"nodeId\" from \"Item\" where id='$I2'"); N2=$(q "select \"nodeId\" from \"Item\" where id='$BR'"); N3=$(q "select \"nodeId\" from \"Item\" where id='$I1'"); SEEN=$(IDS); VER=$(V)
act "$A" '/items?/addStep' "parentId=$I2" "body=Meanwhile" >/dev/null
r=$(act "$A" "/roadmap/$R/edit?/save" "data=$(road 'A Long Trip' '' "$VER" "$(line 0 'Second stop, first' '' ",\"id\":\"$N1\""),$(line 0 'First stop' '' ",\"id\":\"$N3\"")" "$SEEN")"); [[ $r == *redirect* ]] && ok "edited" || bad "edit save" "$r"
[[ $(q "select title from \"Thread\" where id='$P'") == 'A Long Trip' && $(q "select body from \"Item\" where id='$I2'") == 'Second stop, first' ]] && ok "the project and the to-do are renamed with it" || bad "names" "$(q "select body from \"Item\" where id='$I2'")"
[[ $(q "select count(*) from \"Item\" where id='$BR'") == 0 ]] && ok "a stop only the road made goes with its line" || bad "orphan" ""
[[ $(q "select count(*) from \"RoadNode\" where title='Meanwhile' and \"roadmapId\"='$R'") == 1 ]] && ok "what was added in the project meanwhile stays" || bad "meanwhile" ""
q "update \"Thread\" set title='The Trip', slug='$SLUG' where id='$P'; update \"Item\" set body='Second stop' where id='$I2'" >/dev/null
q "update \"RoadNode\" set title='Second stop' where id='$N1'" >/dev/null

echo "== roads"
r=$(get "$A" "/roadmap/$R"); [[ $r == 200* ]] && shows 'The Trip' && shows 'Second stop' && shows 'Which way' && ok "stops, goal and question" || bad "road" "$r"
SLUG=$(q "select slug from \"Thread\" where id='$P'")
r=$(get "$A" "/projects/$SLUG"); shows 'Roadmap' && ok "the project has the tab" || bad "tab" "$r"
post "$A" /projects "title=Plain" "kind=PROJECT" >/dev/null
get "$A" /today >/dev/null; shows 'Next on your roadmap' && ok "Today shows the next stop" || bad "today" ""
q "update \"Thread\" set status='PAUSED' where id='$P'" >/dev/null; get "$A" /today >/dev/null
shows 'Next on your roadmap' && bad "paused" "" || ok "but not of a paused project"
q "update \"Thread\" set status='ACTIVE' where id='$P'" >/dev/null

echo "== next step"
get "$A" "/projects/$SLUG" >/dev/null; shows 'Do something else first' && has 'aria-label="Done: ' && ok "the road's next line is the next step" || bad "suggestion" ""
todos() { q "select count(*) from \"Item\" where \"threadId\"='$P' and type='TODO'"; }
WAS=$(todos); post "$A" "/projects/$SLUG?/setNextStep" "nextStep=Second stop" >/dev/null
r=$(q "select coalesce(\"nextStep\",'-') from \"Thread\" where id='$P'"); [[ $r == - && $(todos) == "$WAS" ]] && ok "a stop's name is not copied" || bad "copied" "$r"
r=$(post "$Bj" "/projects/$SLUG?/finishNextStep" "x=1"); [[ $r == 404* ]] && ok "another user can't finish it" || bad "cross-user" "$r"
# as it was left by the card before
q "update \"Thread\" set \"nextStep\"='Second stop' where id='$P'" >/dev/null
MW=$(q "select id from \"RoadNode\" where title='Meanwhile' and \"roadmapId\"='$R'"); get "$A" "/projects/$SLUG" >/dev/null
has 'aria-label="Done: Meanwhile"' && shows 'Part of Second stop' && ok "it's the first line still to do, inside its stop" || bad "small step" ""
act "$A" "/roadmap/$R?/tick" "node=$MW" "on=1" >/dev/null
r=$(q "select coalesce(t.\"nextStep\",'-')||'|'||(select string_agg(status::text,',') from \"Item\" where \"threadId\"=t.id and body='Second stop') from \"Thread\" t where id='$P'")
[[ $r == '-|DONE' && $(todos) == "$WAS" ]] && ok "ticked: the stop itself is done, and no second to-do" || bad "finish" "$r"
get "$A" "/projects/$SLUG" >/dev/null; ! has 'aria-label="Done: Meanwhile"' && has 'aria-label="Done: ' && ok "and the next one follows" || bad "follows" ""
post "$A" "/projects/$SLUG?/setNextStep" "nextStep=Pack a bag" >/dev/null
post "$A" "/projects/$SLUG?/finishNextStep" "x=1" >/dev/null
[[ $(q "select status from \"Item\" where \"threadId\"='$P' and body='Pack a bag'") == DONE ]] && ok "a step that was no to-do is recorded as done" || bad "record" ""

echo "== open loops by project"
act "$A" '/items?/capture' "text=[] Elsewhere entirely" >/dev/null
get "$A" "/open-loops?project=$P" >/dev/null; shows 'First stop' && ! shows 'Elsewhere entirely' && ok "one project" || bad "project filter" ""
get "$A" "/open-loops?project=none" >/dev/null; shows 'Elsewhere entirely' && ! shows 'First stop' && ok "no project" || bad "none filter" ""
r=$(get "$A" "/open-loops?project=junk"); [[ $r == 200* ]] && shows 'First stop' && ok "junk is ignored" || bad "junk" "$r"


summary
