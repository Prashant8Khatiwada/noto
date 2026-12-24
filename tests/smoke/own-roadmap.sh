#!/usr/bin/env bash
# Roadmaps that stand on their own, and what they and projects do with each other.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Own A" "email=own-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Own B" "email=own-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='own-$TS@example.com'")
line() { echo "{\"level\":$1,\"title\":\"$2\",\"note\":\"$3\"$4}"; }
road() { echo "{\"title\":\"$1\",\"description\":\"\",\"threadId\":\"$2\",\"version\":\"$3\",\"lines\":[$4]}"; }
node() { q "select id from \"RoadNode\" where \"roadmapId\"='$1' and title='$2'"; }
done_() { q "select status from \"Item\" where \"nodeId\"='$1'"; }
LINES="$(line 0 HTTP ''),$(line 1 Verbs 'https://mdn.io/verbs'),$(line 2 GET ''),$(line 2 POST ''),$(line 1 Cookies ''),$(line 1 'Which framework?' ''),$(line 0 SQL ''),$(line 1 Joins '')"

echo "== writing one"
r=$(get "$A" /roadmap/new); [[ $r == 200* ]] && shows 'Anything at all' && shows 'A project you have' && ok "ways to begin" || bad "new" "$r"
X=$(road '' '' '' "$LINES"); r=$(act "$A" '/roadmap/new?/save' "data=$X"); [[ $r == *'Give the roadmap a name'* ]] && ok "needs a name" || bad "name" "$r"
X=$(road Backend '' '' ''); r=$(act "$A" '/roadmap/new?/save' "data=$X"); [[ $r == *'at least one line'* ]] && ok "and a line" || bad "line" "$r"
X=$(road Backend '' '' "$LINES"); r=$(post "$A" '/roadmap/new?/save' "data=$X")
R=$(q "select id from \"Roadmap\" where \"userId\"='$UA'"); [[ $r == 303*"/roadmap/$R" ]] && ok "saved, and shown" || bad "save" "$r"
r=$(q "select string_agg(n.title||'<'||coalesce(p.title,'-'),',' order by n.position) from \"RoadNode\" n left join \"RoadNode\" p on p.id=n.\"parentId\" where n.\"roadmapId\"='$R'")
[[ $r == 'HTTP<-,Verbs<HTTP,GET<Verbs,POST<Verbs,Cookies<HTTP,Which framework?<HTTP,SQL<-,Joins<SQL' ]] && ok "levels kept" || bad "levels" "$r"
[[ $(q "select count(*) from \"Item\" where \"userId\"='$UA'") == 0 ]] && ok "no to-dos came of it" || bad "items" ""
r=$(get "$A" "/roadmap/$R"); [[ $r == 200* ]] && shows 'Cookies' && shows '0 of 5 done' && ok "its page" || bad "page" "$r"
r=$(get "$A" /roadmap); [[ $r == 200* ]] && shows 'Backend' && shows 'Next: HTTP' && ok "in the list" || bad "list" "$r"

echo "== what a stop can hold"
K="$(line 0 Mustang 'A **free** page' ',"label":"Day 1","icon":"mountain"'),$(line 1 Map '' ',"kind":"LINK","url":"https://maps.io/m"'),$(line 1 Sleep '' ',"kind":"CHOICE"'),$(line 2 Tent ''),$(line 2 Inn '' ',"url":"https://inn.io"'),$(line 1 'Open in May' '' ',"kind":"QUESTION"')"
X=$(road Trek '' '' "$K"); post "$A" '/roadmap/new?/save' "data=$X" >/dev/null; T=$(q "select id from \"Roadmap\" where \"userId\"='$UA' and title='Trek'")
get "$A" "/roadmap/$T" >/dev/null; shows 'Day 1' && shows 'one is enough' && has 'https://maps.io/m' && shows '0 of 2 done' && ok "page, link, choice and question" || bad "kinds" "$(text | grep -o '[0-9]* of [0-9]* done' | head -1)"
act "$A" "/roadmap/$T?/tick" "node=$(node $T Tent)" "on=1" >/dev/null; get "$A" "/roadmap/$T" >/dev/null; shows '1 of 2 done' && ok "one of a choice is enough" || bad "choice" ""
for bad_ in ',"url":"javascript:alert(1)"' ',"icon":"<b>"' ',"kind":"NOPE"'; do X=$(road Bad '' '' "$(line 0 X '' "$bad_")"); r=$(act "$A" '/roadmap/new?/save' "data=$X"); [[ $r == *failure* ]] || bad "accepts $bad_" "$r"; done; [[ $(q "select count(*) from \"Roadmap\" where title='Bad' and \"userId\"='$UA'") == 0 ]] && ok "nothing odd gets in" || bad "odd" ""
post "$A" '/projects?/create' "title=Trek" "roadmap=$T" >/dev/null; r=$(q "select string_agg(type||':'||body,',' order by body) from \"Item\" where \"nodeId\" in (select id from \"RoadNode\" where \"roadmapId\"='$T')")
[[ $r == 'TODO:Day 1: Mustang,LOOP:Open in May,TODO:Sleep' ]] && ok "in a project: to-dos and a question, no to-do of a link" || bad "project" "$r"
[[ $(q "select status from \"Item\" where \"nodeId\"='$(node $T Sleep)'") == DONE && $(q "select count(*) from \"Item\" where body like '%https://maps.io/m%' and type='NOTE' and \"userId\"='$UA'") == 1 ]] && ok "what was picked is done, the link is reference" || bad "picked" ""
q "delete from \"Item\" where \"userId\"='$UA'; delete from \"Thread\" where \"userId\"='$UA'; delete from \"Roadmap\" where id='$T'" >/dev/null

echo "== ticking"
act "$A" "/roadmap/$R?/tick" "node=$(node $R Verbs)" "on=1" >/dev/null
r=$(q "select string_agg(title,',' order by position) from \"RoadNode\" where \"roadmapId\"='$R' and done"); [[ $r == 'Verbs,GET,POST' ]] && ok "a topic takes its steps with it" || bad "tick" "$r"
act "$A" "/roadmap/$R?/tick" "node=$(node $R GET)" "on=0" >/dev/null
r=$(q "select string_agg(title,',' order by position) from \"RoadNode\" where \"roadmapId\"='$R' and done"); [[ $r == 'POST' ]] && ok "unticking one keeps the other" || bad "untick" "$r"

echo "== not yours"
[[ $(get "$Bj" "/roadmap/$R") == 404* && $(get "$Bj" "/roadmap/$R/edit") == 404* ]] && ok "another user can't see it" || bad "see" ""
[[ $(get "$A" /roadmap/nonsense) == 404* ]] && ok "nor is a wrong address an error" || bad "bad id" ""
r=$(act "$Bj" "/roadmap/$R?/tick" "node=$(node $R SQL)" "on=1"); r2=$(act "$Bj" "/roadmap/$R?/delete" "confirm=1"); X=$(road Mine '' "$(q "select to_char(\"updatedAt\",'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') from \"Roadmap\" where id='$R'")" "$(line 0 Taken '')"); r3=$(act "$Bj" "/roadmap/$R/edit?/save" "data=$X")
[[ $r == *failure* && $r2 == *failure* && $r3 == *failure* && $(q "select title from \"Roadmap\" where id='$R'") == Backend ]] && ok "nor tick, delete or change it" || bad "cross" "$r $r2 $r3"
r=$(act "$Bj" '/projects?/create' "title=Stolen" "roadmap=$R"); [[ $r == *failure* && $(q "select count(*) from \"Thread\" where title='Stolen' and \"userId\"<>'$UA'") == 0 ]] && ok "nor make a project of it" || bad "steal" "$r"
X=$(road Copy '' '' "$(line 0 X '' ",\"id\":\"$(node $R SQL)\"")"); act "$Bj" '/roadmap/new?/save' "data=$X" >/dev/null; [[ $(q "select title from \"RoadNode\" where id='$(node $R SQL)'") == SQL ]] && ok "nor take over its lines" || bad "ids" ""

echo "== editing"
V=$(q "select to_char(\"updatedAt\",'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') from \"Roadmap\" where id='$R'")
ID() { echo ",\"id\":\"$(node $R "$1")\""; }
# Verbs goes; its steps move under Cookies; a new stage goes over Joins
NEXT="$(line 0 HTTP '' "$(ID HTTP)"),$(line 1 Cookies '' "$(ID Cookies)"),$(line 2 GET '' "$(ID GET)"),$(line 2 POST '' "$(ID POST)"),$(line 1 'Which framework?' '' "$(ID 'Which framework?')"),$(line 1 Status 'https://http.cat'),$(line 0 Data ''),$(line 1 Joins '' "$(ID Joins)")"
X=$(road Backend '' "$V" "$NEXT"); r=$(post "$A" "/roadmap/$R/edit?/save" "data=$X"); [[ $r == 303* ]] && ok "saved" || bad "edit" "$r"
r=$(q "select string_agg(n.title||'<'||coalesce(p.title,'-')||(case when n.done then '*' else '' end),',' order by n.position) from \"RoadNode\" n left join \"RoadNode\" p on p.id=n.\"parentId\" where n.\"roadmapId\"='$R'")
[[ $r == 'HTTP<-,Cookies<HTTP,GET<Cookies,POST<Cookies*,Which framework?<HTTP,Status<HTTP,Data<-,Joins<Data' ]] && ok "moved, removed and added; ticks kept" || bad "tree" "$r"
r=$(act "$A" "/roadmap/$R/edit?/save" "data=$X"); [[ $r == *'changed somewhere else'* ]] && ok "an old copy doesn't overwrite" || bad "stale" "$r"

echo "== shown in a project"
post "$A" "/projects?/create" "title=House" "kind=PROJECT" >/dev/null; H=$(q "select id from \"Thread\" where \"userId\"='$UA' and title='House'")
r=$(act "$Bj" "/roadmap/$R?/place" "threadId=$H"); [[ $r == *failure* ]] && ok "not by another user" || bad "place cross" "$r"
act "$A" "/roadmap/$R?/place" "threadId=$H" >/dev/null; get "$A" '/projects/house?view=roadmap' >/dev/null; shows 'Cookies' && [[ $(q "select count(*) from \"Item\" where \"userId\"='$UA'") == 0 ]] && ok "there to see, no to-dos made" || bad "place" ""
r=$(act "$A" '/projects?/create' "title=Again" "roadmap=$R"); [[ $r == *'in a project already'* ]] && ok "one project at a time" || bad "twice" "$r"
act "$A" "/roadmap/$R?/place" "threadId=" >/dev/null; [[ $(q "select \"threadId\" is null from \"Roadmap\" where id='$R'") == t ]] && ok "and out again" || bad "out" ""

echo "== a project made of it"
r=$(post "$A" '/projects?/create' "title=Learn backend" "roadmap=$R"); [[ $r == 303*/projects/learn-backend ]] && ok "made" || bad "make" "$r"
P=$(q "select id from \"Thread\" where \"userId\"='$UA' and slug='learn-backend'")
r=$(q "select string_agg(body,',' order by \"createdAt\") from \"Item\" where \"threadId\"='$P' and type='TODO' and \"parentId\" is null and day is null"); [[ $r == 'HTTP,Data' ]] && ok "stages are to-dos without a date" || bad "stages" "$r"
r=$(q "select string_agg(body,',' order by position) from \"Item\" where \"parentId\"=(select id from \"Item\" where \"threadId\"='$P' and body='HTTP')"); [[ $r == 'Cookies,Status' ]] && ok "topics are their steps" || bad "steps" "$r"
r=$(q "select string_agg(body,',') from \"Item\" where \"threadId\"='$P' and type='LOOP' and status='OPEN'"); [[ $r == 'Which framework?' ]] && ok "what asks is an open question" || bad "question" "$r"
get "$A" '/projects/learn-backend?view=reference' >/dev/null; shows 'HTTP' && has 'https://http.cat' && ok "links are reference" || bad "reference" ""
get "$A" /projects/learn-backend >/dev/null; shows 'Status' && ok "and all of it is on the timeline" || bad "timeline" ""
get "$A" /today >/dev/null; shows 'Next on your roadmap' && ok "Today knows the next stop" || bad "today" ""

echo "== one thing, two places"
COOK=$(node $R Cookies); act "$A" "/roadmap/$R?/tick" "node=$COOK" "on=1" >/dev/null; [[ $(done_ "$COOK") == DONE ]] && ok "ticked on the road, done in the project" || bad "road to item" ""
ST=$(node $R Joins); act "$A" '/items?/status' "id=$(q "select id from \"Item\" where \"nodeId\"='$ST'")" "status=DONE" "resolution=" >/dev/null
get "$A" "/roadmap/$R" >/dev/null; shows '3 of 5 done' && ok "ticked in the project, done on the road" || bad "item to road" "$(text | grep -o '[0-9]* of [0-9]* done' | head -1)"
r=$(act "$A" "/roadmap/$R?/tick" "node=$(node $R 'Which framework?')" "on=1"); [[ $r == *'Answer it in its project'* ]] && ok "a question wants an answer" || bad "answer" "$r"
act "$A" "/roadmap/$R?/tick" "node=$(node $R HTTP)" "on=1" >/dev/null; [[ $(done_ "$(node $R HTTP)") == OPEN && $(done_ "$(node $R Status)") == DONE ]] && ok "so its stage stays open" || bad "stage" ""
V=$(q "select to_char(\"updatedAt\",'YYYY-MM-DD\"T\"HH24:MI:SS.MS\"Z\"') from \"Roadmap\" where id='$R'")
MORE="$(line 0 'HTTP basics' '' "$(ID HTTP)"),$(line 1 Cookies '' "$(ID Cookies)"),$(line 1 Caching ''),$(line 0 Deploy '')"
X=$(road Backend '' "$V" "$MORE"); post "$A" "/roadmap/$R/edit?/save" "data=$X" >/dev/null
r=$(q "select string_agg(body,',' order by \"createdAt\",position) from \"Item\" where \"threadId\"='$P' and type='TODO' and \"parentId\" is null")
[[ $r == 'HTTP basics,Data,Deploy' && $(q "select count(*) from \"Item\" where \"threadId\"='$P' and body='Caching' and \"parentId\" is not null") == 1 ]] && ok "an edit reaches the project; nothing there is deleted" || bad "sync" "$r"
r=$(act "$A" "/roadmap/$R?/delete" "confirm=1"); [[ $r == *redirect* && $(q "select count(*) from \"Item\" where \"threadId\"='$P' and body='Deploy' and \"nodeId\" is null") == 1 ]] && ok "deleting it keeps the to-dos" || bad "delete" "$r"
summary
