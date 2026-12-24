#!/usr/bin/env bash
# Conversations: a checked draft saves into a new project, an existing one or none.
# Never calls a real provider.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Conv A" "email=conv-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Conv B" "email=conv-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='conv-$TS@example.com'")
UB=$(q "select id from \"User\" where email='conv-b-$TS@example.com'")
LINES='[{"type":"TODO","text":"Week one +learn","day":"2027-01-06","steps":["Read","Build"]},{"type":"LOOP","text":"Which stack","day":"","steps":[]},{"type":"NOTE","text":"# Goal\n- ship","day":"","steps":[]}]'
data() { echo "{\"target\":\"$1\",\"draft\":{\"title\":\"$2\",\"description\":\"About it\",\"nextStep\":\"Begin\",\"lines\":$3},\"conversation\":\"$4\"}"; }

r=$(get "$A" /import); [[ $r == 200* ]] && shows 'Turn it into a project' && ok "page" || bad "page" "$r"
shows 'Copy prompt' && ok "without a key: copy a prompt" || bad "manual" ""
r=$(get "$A" '/conversations?project=x'); [[ $r == 308*'/import?project=x' ]] && ok "the old address still works" || bad "old address" "$r"
r=$(curl -s -b "$A" -H "Origin: $B" -H 'content-type: application/json' -d '{"text":"hi","action":"summary"}' "$B/ai/conversation")
[[ $r == *'Set up AI in Settings'* ]] && ok "endpoint needs a key" || bad "endpoint" "$r"

echo "== new project"
r=$(post "$A" '/import?/save' "data=$(data new 'AI Lab' "$LINES" 'You: hello')")
[[ $r == 303*'/projects/ai-lab' ]] && ok "goes to the project" || bad "save" "$r"
r=$(q "select t.\"nextStep\"||'|'||(select count(*) from \"Item\" i where i.\"threadId\"=t.id and \"parentId\" is null)||'|'||(select count(*) from \"Item\" i where i.\"threadId\"=t.id and \"parentId\" is not null) from \"Thread\" t where \"userId\"='$UA'")
[[ $r == 'Begin|4|2' ]] && ok "next step, 3 lines + the original, 2 steps" || bad "rows" "$r"
r=$(q "select coalesce(day::text,'someday')||'|'||tags[1] from \"Item\" where \"userId\"='$UA' and body like 'Week one%'")
[[ $r == '2027-01-06|learn' ]] && ok "day and tag kept" || bad "day" "$r"
F=$(q "select id from \"Attachment\" where \"userId\"='$UA'")
get "$A" "/files/$F" >/dev/null; grep -q 'You: hello' "$D/body" && ok "original kept as a file" || bad "file" ""
r=$(get "$Bj" "/files/$F"); [[ $r == 404* ]] && ok "only the owner opens it" || bad "file access" "$r"

r=$(q "select count(*) from \"Item\" where \"userId\"='$UA' and \"nodeId\" is not null"); [[ $r == 0 ]] && ok "no roadmap unless asked" || bad "road" "$r"

echo "== roadmap"
PLAN='[{"type":"TODO","text":"Week one","day":"","steps":[]},{"type":"LOOP","text":"Which stack","day":"","steps":[]},{"type":"TODO","text":"Week two","day":"","steps":["Read"]}]'
planned() { echo "{\"road\":true,\"target\":\"$1\",\"draft\":{\"title\":\"$2\",\"description\":\"\",\"nextStep\":\"\",\"lines\":$PLAN},\"conversation\":\"\"}"; }
r=$(post "$Bj" '/import?/save' "data=$(planned new Trip)"); [[ $r == 303*'/projects/trip?view=roadmap' ]] && ok "lands on the roadmap" || bad "plan" "$r"
PT=$(q "select id from \"Thread\" where \"userId\"='$UB'")
post "$Bj" '/import?/save' "data=$(planned "$PT" '')" >/dev/null
r=$(q "select string_agg(n.title,',' order by n.position) from \"RoadNode\" n join \"Roadmap\" r on r.id=n.\"roadmapId\" where r.\"threadId\"='$PT'"); [[ $r == 'Week one,Week two,Read,Week one,Week two,Read' ]] && ok "to-dos in order; a second plan goes after the first" || bad "stops" "$r"
q "delete from \"Thread\" where id='$PT'; delete from \"Item\" where \"userId\"='$UB'" >/dev/null

echo "== elsewhere"
PA=$(q "select id from \"Thread\" where \"userId\"='$UA'")
r=$(post "$A" '/import?/save' "data=$(data "$PA" '' "$LINES" '')")
[[ $r == 303*'/projects/ai-lab' && $(q "select \"nextStep\" from \"Thread\" where id='$PA'") == Begin ]] && ok "existing project" || bad "existing" "$r"
r=$(post "$A" '/import?/save' "data=$(data '' '' "$LINES" '')")
[[ $r == 303*'/open-loops' ]] && ok "no project" || bad "none" "$r"

echo "== refused"
r=$(act "$Bj" '/import?/save' "data=$(data "$PA" '' "$LINES" 'x')")
[[ $r == *'Project not found'* && $(q "select (select count(*) from \"Item\" where \"userId\"='$UB')+(select count(*) from \"Attachment\" where \"userId\"='$UB')") == 0 ]] && ok "another user's project; nothing saved" || bad "cross-user" "$r"
r=$(act "$A" '/import?/save' "data=$(data new '' "$LINES" '')"); [[ $r == *'Give the project a name'* ]] && ok "a project needs a name" || bad "name" "$r"
r=$(act "$A" '/import?/save' "data=$(data new X '[]' '')"); [[ $r == *'Pick at least one line'* ]] && ok "needs a line" || bad "empty" "$r"
r=$(act "$A" '/import?/save' "data=nonsense"); [[ $r == *'"status":400'* ]] && ok "garbage refused" || bad "garbage" "$r"

summary
