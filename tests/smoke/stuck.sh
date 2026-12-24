#!/usr/bin/env bash
# "I'm stuck here": small steps for a stop. Answers need the stand-in from fake-ai.mjs.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=St A" "email=st-a-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=St B" "email=st-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='st-a-$TS@example.com'")
post "$A" '/roadmap/new?/save' 'data={"title":"Stuck road","description":"","threadId":"","version":"","seen":[],"lines":[{"level":0,"title":"Start","note":""},{"level":0,"title":"Pack","note":"The page of Pack"},{"level":1,"title":"List","note":""},{"level":1,"title":"Boots","note":""},{"level":0,"title":"Go","note":""}]}' >/dev/null
R=$(q "select id from \"Roadmap\" where \"userId\"='$UA'")
node() { q "select id from \"RoadNode\" where \"roadmapId\"='$R' and title='$1'"; }
stuck() { curl -s -b "$1" -H "Origin: $B" -H 'content-type: application/json' -d "$2" "$B/ai/stuck"; }
order() { q "select string_agg(title,',' order by position) from \"RoadNode\" where \"roadmapId\"='$R'"; }
ST=$(node Pack); ASK="{\"road\":\"$R\",\"stop\":\"$ST\",\"why\":\"\",\"not\":[]}"

get "$A" "/roadmap/$R" >/dev/null; ! shows 'stuck here' && ok "not offered without a key" || bad "offered" ""
r=$(stuck "$A" "$ASK"); [[ $r == *'Set up AI in Settings first'* ]] && ok "no key, no answer" || bad "no key" "$r"

echo "== putting them on the road"
act "$A" "/roadmap/$R?/tick" "node=$(node List)" on=1 >/dev/null
q "update \"Item\" set day='2027-01-05' where \"nodeId\"='$ST'" >/dev/null
act "$A" "/roadmap/$R?/steps" "stop=$ST" 'steps=["One small","Two small"]' >/dev/null
[[ $(order) == 'Start,Pack,List,One small,Two small,Boots,Go' ]] && ok "before what's still to do there" || bad "order" "$(order)"
r=$(q "select string_agg(i.body||':'||i.status||':'||i.day,',' order by i.position) from \"Item\" i where i.\"parentId\"=(select id from \"Item\" where \"nodeId\"='$ST')")
[[ $r == 'List:DONE:'*'One small:OPEN:2027-01-05,Two small:OPEN:2027-01-05,Boots:OPEN'* ]] && ok "in the project too, on its day" || { r2=$r; [[ $r == *'One small:OPEN:2027-01-05,Two small:OPEN:2027-01-05'* ]] && ok "in the project too, on its day" || bad "items" "$r2"; }
r=$(act "$Bj" "/roadmap/$R?/steps" "stop=$ST" 'steps=["Theirs"]'); [[ $r == *'"status":404'* ]] && ok "not by anyone else" || bad "FOREIGN" "$r"
for x in '[]' '{' '[""]' '["a","b","c","d","e","f"]'; do r=$(act "$A" "/roadmap/$R?/steps" "stop=$ST" "steps=$x"); [[ $r == *'"status":400'* ]] || bad "input $x" "$r"; done; ok "odd input is refused"
act "$A" "/roadmap/$R?/tick" "node=$(node Go)" on=1 >/dev/null; r=$(act "$A" "/roadmap/$R?/steps" "stop=$(node Go)" 'steps=["Late"]'); [[ $r == *'"status":404'* ]] && ok "not on a stop that's done" || bad "done stop" "$r"

[[ -z ${FAKE_AI:-} ]] && { echo "SKIP  answers: FAKE_AI is not set"; summary; exit; }
echo "== asking"
for j in "$A" "$Bj"; do act "$j" '/settings?/saveAi' provider=ANTHROPIC model=claude-opus-5-6 "key=sk-ant-test-$TS-abcdWXYZ" >/dev/null; done
get "$A" "/roadmap/$R" >/dev/null; shows 'stuck here' && ok "offered at the stop" || bad "offer" ""
r=$(stuck "$A" "$ASK"); [[ $r == '{"steps":["Write down one question","Ask one friend","Look it up"]}' ]] && ok "three at most, none that's there" || bad "steps" "$r"
[[ $(order) != *'Ask one friend'* ]] && ok "nothing is saved by asking" || bad "saved" ""
sent=$(curl -s "$FAKE_AI/last"); [[ $sent == *'The page of Pack'*'[done] List'* && $sent == *'<- stuck here'* && $sent != *"st-a-$TS"* ]] && ok "it knows the road and the page" || bad "sent" "$sent"
r=$(stuck "$A" "{\"road\":\"$R\",\"stop\":\"$ST\",\"why\":\"no time\",\"not\":[]}"); [[ $r == *'ten minutes tomorrow'* ]] && ok "and what's in the way" || bad "why" "$r"
r=$(stuck "$Bj" "$ASK"); [[ $r == *'gone'* ]] && ok "nobody else's road" || bad "STUCK LEAK" "$r"
summary
