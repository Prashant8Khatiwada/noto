#!/usr/bin/env bash
# Walking a road together: the link, everyone's own ticks, and what the others never see.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Maya Secretname" "email=wt-a-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Ben Othername" "email=wt-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='wt-a-$TS@example.com'")
UB=$(q "select id from \"User\" where email='wt-b-$TS@example.com'")
anon() { curl -s -o "$D/body" -w '%{http_code}' "$B$1"; }
post "$A" '/roadmap/new?/save' 'data={"title":"Long walk","description":"","threadId":"","version":"","seen":[],"lines":[{"level":0,"title":"Pack","note":"The page of Pack"},{"level":1,"title":"Boots","note":""},{"level":1,"title":"Rope","note":""},{"level":0,"title":"Climb","note":""},{"level":0,"title":"Is it open?","note":""}]}' >/dev/null
R=$(q "select id from \"Roadmap\" where \"userId\"='$UA'"); P=$(q "select \"threadId\" from \"Roadmap\" where id='$R'")
node() { q "select id from \"RoadNode\" where \"roadmapId\"='$R' and title like '$1%'"; }
ticks() { q "select count(*) from \"WalkTick\" t join \"Walker\" w on w.id=t.\"walkerId\" where w.\"roadmapId\"='$R'"; }
q "insert into \"Item\" (id,\"userId\",\"threadId\",type,body,\"updatedAt\") values (gen_random_uuid(),'$UA','$P','TODO','Loose private thing',now())" >/dev/null
V=$(q "select \"updatedAt\" from \"Roadmap\" where id='$R'")

echo "== the link"
r=$(act "$Bj" "/roadmap/$R?/invite" x=1); [[ $r == *'"status":404'* ]] && ok "not on somebody else's road" || bad "invite" "$r"
act "$A" "/roadmap/$R?/invite" x=1 >/dev/null; T=$(q "select \"walkToken\" from \"Roadmap\" where id='$R'"); [[ ${#T} -ge 30 ]] && ok "made" || bad "token" "$T"
[[ $(q "select \"updatedAt\" from \"Roadmap\" where id='$R'") == "$V" ]] && ok "an open editor can still save" || bad "version" ""
r=$(anon "/walk/$T"); [[ $r == 200 ]] && shows 'Maya asks you to come along' && shows 'Climb' && ok "shows the road, without an account" || bad "invitation" "$r"
! has 'The page of Pack' && ! has 'Secretname' && ! has 'Loose private' && ! has "$UA" && ! has "$P" && ! has "$R" && ok "and nothing else" || bad "invitation LEAK" ""
r=$(anon "/walk/${T}x"); [[ $r == 404 ]] && ok "a wrong link" || bad "wrong link" "$r"
r=$(get "$Bj" "/roadmap/walk/$R"); [[ $r == 404* ]] && ok "not before coming along" || bad "early" "$r"
r=$(get "$A" "/walk/$T"); [[ $r == 303*"/roadmap/$R" ]] && ok "its owner goes to their own page" || bad "owner" "$r"

echo "== walking"
r=$(post "$Bj" "/walk/$T" x=1); [[ $r == 303*"/roadmap/walk/$R" ]] && ok "came along" || bad "join" "$r"
post "$Bj" "/walk/$T" x=1 >/dev/null; [[ $(q "select count(*) from \"Walker\" where \"roadmapId\"='$R'") == 2 ]] && ok "once" || bad "twice" ""
r=$(get "$Bj" "/roadmap/walk/$R"); [[ $r == 200* ]] && shows 'The page of Pack' && shows 'Maya' && ok "the road with its pages" || bad "walk" "$r"
! has 'Secretname' && ! has 'Loose private' && ! has "$UA" && ! has "$P" && ! has '@example.com","name":"Maya' && ! has "wt-a-$TS" && ok "nothing of the project or its owner" || bad "walk LEAK" ""
act "$Bj" "/roadmap/walk/$R?/tick" "node=$(node Boots)" on=1 >/dev/null; [[ $(ticks) == 1 ]] && ok "a step" || bad "step" "$(ticks)"
act "$Bj" "/roadmap/walk/$R?/tick" "node=$(node Rope)" on=1 >/dev/null; [[ $(ticks) == 3 ]] && ok "the last step ticks its stop" || bad "stop" "$(ticks)"
act "$Bj" "/roadmap/walk/$R?/tick" "node=$(node 'Is it')" on=1 >/dev/null; [[ $(ticks) == 4 ]] && ok "a question, for themselves" || bad "question" "$(ticks)"
[[ $(q "select count(*) from \"Item\" where \"userId\"='$UA' and status='DONE'") == 0 && $(q "select count(*) from \"Item\" where \"userId\"='$UB'") == 0 ]] && ok "the owner's to-dos stay as they are" || bad "items touched" ""
get "$A" "/roadmap/$R" >/dev/null; shows 'on the way to Climb' && shows 'Reached Is it open?' && ! has 'Othername' && ! has "wt-b-$TS" && ok "the owner sees how far they are" || bad "owner view" ""
act "$Bj" "/roadmap/walk/$R?/tick" "node=$(node Rope)" on=0 >/dev/null; [[ $(ticks) == 2 ]] && ok "taken back" || bad "untick" "$(ticks)"
r=$(act "$A" "/roadmap/walk/$R?/tick" "node=$(node Rope)" on=1); [[ $r == *'"status":404'* ]] && ok "the owner ticks on their own page" || bad "owner tick" "$r"
r=$(act "$Bj" "/roadmap/$R?/tick" "node=$(node Rope)" on=1); [[ $r == *'"status":404'* ]] && ok "and nobody else there" || bad "FOREIGN TICK" "$r"
get "$Bj" /roadmap >/dev/null; shows 'Walking along' && shows 'Long walk' && ok "in their list" || bad "list" ""
get "$Bj" /today >/dev/null; shows 'Long walk, with Maya' && ok "and on Today" || bad "today" ""
for u in "/roadmap/$R" "/roadmap/$R/edit" "/roadmap/publish?project=$P" "/shared/$P"; do r=$(get "$Bj" "$u"); [[ $r == 404* ]] || bad "OPEN $u" "$r"; done; ok "the rest stays closed"

echo "== waving"
WA=$(q "select id from \"Walker\" where \"userId\"='$UA'"); WB=$(q "select id from \"Walker\" where \"userId\"='$UB'")
act "$Bj" "/roadmap/walk/$R?/wave" "walker=$WA" >/dev/null; get "$A" "/roadmap/$R" >/dev/null; shows 'Ben waved at you' && shows 'Wave back' && ok "a wave arrives" || bad "wave" ""
r=$(act "$Bj" "/roadmap/walk/$R?/wave" "walker=$WB"); [[ $r == *'"status":404'* ]] && ok "not at yourself" || bad "self" "$r"

echo "== pictures"
F=$(q "insert into \"Attachment\" (id,\"userId\",name,mime,size,data) values (gen_random_uuid(),'$UA','p.png','image/png',4,'\\x89504e47') returning id" | head -1)
r=$(get "$Bj" "/files/$F"); [[ $r == 404* ]] && ok "not any file of the owner's" || bad "FILE LEAK" "$r"
q "update \"RoadNode\" set note='![p](/files/$F)' where id='$(node Climb)'" >/dev/null; r=$(get "$Bj" "/files/$F"); [[ $r == 200* ]] && ok "the ones on the road's pages" || bad "file" "$r"

echo "== leaving"
r=$(act "$Bj" "/roadmap/$R?/takeOff" "walker=$WA"); [[ $r == *'"status":404'* ]] && ok "only the owner takes people off" || bad "takeOff" "$r"
r=$(act "$A" "/roadmap/$R?/takeOff" "walker=$WA"); [[ $r == *'"status":404'* ]] && ok "the owner stays" || bad "owner off" "$r"
act "$A" "/roadmap/$R?/closeInvite" x=1 >/dev/null; r=$(anon "/walk/$T"); [[ $r == 404 ]] && ok "the link is off" || bad "off" "$r"
r=$(get "$Bj" "/roadmap/walk/$R"); [[ $r == 200* ]] && ok "who's on it stays" || bad "stays" "$r"
act "$A" "/roadmap/$R?/takeOff" "walker=$WB" >/dev/null; r=$(get "$Bj" "/roadmap/walk/$R"); [[ $r == 404* && $(ticks) == 0 ]] && ok "taken off, ticks gone" || bad "off" "$r"
r=$(get "$Bj" "/files/$F"); [[ $r == 404* ]] && ok "pictures too" || bad "FILE AFTER" "$r"
act "$A" "/roadmap/$R?/invite" x=1 >/dev/null; T2=$(q "select \"walkToken\" from \"Roadmap\" where id='$R'"); [[ $T2 != "$T" ]] && ok "a new link is a different one" || bad "same link" ""
post "$Bj" "/walk/$T2" x=1 >/dev/null; act "$Bj" "/roadmap/walk/$R?/leave" confirm=1 >/dev/null; [[ $(q "select count(*) from \"Walker\" where \"userId\"='$UB'") == 0 ]] && ok "left" || bad "leave" ""
summary
