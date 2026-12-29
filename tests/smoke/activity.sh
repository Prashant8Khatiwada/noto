#!/usr/bin/env bash
# Choosing what stays when a project is deleted, and the log of what was done.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Log A" "email=act-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Log B" "email=act-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='act-$TS@example.com'")
UB=$(q "select id from \"User\" where email='act-b-$TS@example.com'")
thread() { q "select id from \"Thread\" where \"userId\"='$UA' and slug='$1'"; }
left() { q "select coalesce(string_agg(split_part(body,E'\n',1),',' order by body),'') from \"Item\" where \"userId\"='$UA' and body like '$1%'"; }
log() { q "select count(*) from \"Activity\" where \"userId\"='$UA' and what='$1' and did='$2' and title like '$3'"; }

# a project with a road of two stops (one ticked), a note, a to-do with a step, a question, a decision
make() { local n=$1
  post "$A" '/roadmap/new?/save' "data={\"title\":\"$n\",\"description\":\"\",\"threadId\":\"\",\"version\":\"\",\"seen\":[],\"lines\":[{\"level\":0,\"title\":\"$n one\",\"note\":\"page\"},{\"level\":1,\"title\":\"$n step\",\"note\":\"\"},{\"level\":0,\"title\":\"$n two\",\"note\":\"\"}]}" >/dev/null
  T=$(thread "$2"); R=$(q "select id from \"Roadmap\" where \"threadId\"='$T'")
  act "$A" "/roadmap/$R?/tick" "node=$(q "select id from \"RoadNode\" where \"roadmapId\"='$R' and title='$n one'")" "on=1" >/dev/null
  act "$A" '/items?/capture' "text=$n note" "threadId=$T" >/dev/null
  act "$A" '/items?/capture' "text=[] $n todo
  $n todo step" "threadId=$T" >/dev/null
  act "$A" '/items?/capture' "text=? $n question" "threadId=$T" >/dev/null
  act "$A" '/items?/decide' "title=$n decision" "decision=Yes" "reasoning=Because" "threadId=$T" >/dev/null; }

echo "== what's in it"
make Alpha alpha
r=$(curl -s -b "$A" "$B/projects/alpha/contents"); [[ $r == '{"roadOnly":false,"road":true,"published":false,"notes":1,"decisions":1,"todos":2,"roadTodos":1}' ]] && ok "counted" || bad "contents" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$Bj" "$B/projects/alpha/contents"); [[ $r == 404 ]] && ok "not for others" || bad "others" "$r"

echo "== only the roadmap stays"
act "$A" '/projects/alpha?/shareOn' 'x=1' >/dev/null; K=$(q "select token from \"ShareLink\" where \"threadId\"='$T'")
r=$(act "$Bj" '/projects/alpha?/delete' "confirm=1" "chosen=1"); [[ -n $(thread alpha) ]] && ok "B can't delete it" || bad "B" "$r"
r=$(act "$A" '/projects/alpha?/delete' "confirm=1" "chosen=1" "keep=roadmap"); [[ $r == *"/roadmap/$R"* ]] && ok "leads to the roadmap" || bad "delete" "$r"
[[ $(left Alpha) == 'Alpha one,Alpha step,Alpha two' && $(q "select count(*) from \"Decision\" where \"userId\"='$UA'") == 0 ]] && ok "the rest is gone, its own to-dos are there" || bad "left" "$(left Alpha)"
get "$A" "/roadmap/$R" >/dev/null; shows 'Alpha one' && shows '1 of 2 done' && ok "with its ticks" || bad "road" "$(text | grep -o '[0-9]* of [0-9]* done')"
get "$A" /roadmap >/dev/null; shows Alpha && ok "it's under Roadmap" || bad "list" ""
get "$A" /projects >/dev/null; ! shows Alpha && ok "and not under Projects" || bad "projects" ""
r=$(get "$A" /projects/alpha); [[ $r == "303 $B/roadmap/$R" ]] && ok "links to the project lead to it" || bad "old link" "$r"
r=$(get "$A" "/s/$K"); [[ -n $K && $r == 404* ]] && ok "the shared link is off" || bad "shared" "$r"
r=$(act "$A" '/items?/capture' "text=#alpha hello"); [[ $r == *failure* ]] && ok "nothing can be filed in it" || bad "file" "$r"
r=$(act "$A" "/roadmap/$R?/tick" "node=$(q "select id from \"RoadNode\" where \"roadmapId\"='$R' and title='Alpha two'")" "on=1"); [[ $r == *success* ]] && ok "it can be ticked" || bad "tick" "$r"
two=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Alpha two'")
act "$A" '/items?/road' "id=$two" "on=0" >/dev/null; [[ $(q "select \"threadId\" is null from \"Item\" where id='$two'") == t ]] && ok "what comes off it is in no project" || bad "off" ""
r=$(act "$A" '/projects/alpha?/revive' 'x=1'); get "$A" /projects >/dev/null; shows Alpha && ok "a project again" || bad "revive" "$r"
r=$(act "$A" '/projects/alpha?/delete' "confirm=1" "chosen=1" "keep=roadmap"); r=$(act "$A" "/roadmap/$R?/delete" "confirm=1"); [[ $r == *redirect* && -z $(thread alpha) ]] && ok "deleting it leaves nothing behind" || bad "delete road" "$r"
q "delete from \"Item\" where \"userId\"='$UA'" >/dev/null

echo "== everything stays, or nothing"
make Beta beta; act "$A" '/projects/beta?/delete' "confirm=1" >/dev/null
r=$(q "select (select count(*) from \"Item\" where \"userId\"='$UA' and \"threadId\" is null)||'|'||(select count(*) from \"Item\" where \"threadId\"='$T')||'|'||(select count(*) from \"Decision\" where \"userId\"='$UA' and \"threadId\" is null)"); [[ $r == '4|3|1' ]] && ok "without a choice nothing is lost" || bad "keep all" "$r"
act "$A" '/projects/beta?/delete' "confirm=1" "chosen=1" >/dev/null; r=$(left Beta); [[ $r == 'Beta note,Beta question,Beta todo,Beta todo step' ]] && ok "then the roadmap alone" || bad "road alone" "$r"
make Gamma gamma; act "$A" '/projects/gamma?/delete' "confirm=1" "chosen=1" >/dev/null
r="$(left Gamma)$(thread gamma)$(q "select count(*) from \"Decision\" where title like 'Gamma%'  and \"userId\"='$UA'")"; [[ $r == 0 ]] && ok "keeping nothing deletes everything" || bad "all" "$r"
make Delta delta; act "$A" '/projects/delta?/delete' "confirm=1" "chosen=1" "keep=notes" "keep=decisions" >/dev/null
r="$(left Delta)$(q "select count(*) from \"Decision\" where title like 'Delta%' and \"userId\"='$UA'")"; [[ $r == 'Delta note1' ]] && ok "only notes and decisions" || bad "some" "$r"
make Zeta zeta; act "$A" '/projects/zeta?/delete' "confirm=1" "chosen=1" "keep=todos" >/dev/null
[[ $(left Zeta) == 'Zeta one,Zeta question,Zeta step,Zeta todo,Zeta todo step' ]] && ok "to-dos: what the road wrote and nobody touched goes" || bad "todos" "$(left Zeta)"

echo "== the log"
[[ $(log roadmap created Gamma) == 1 && $(log project created Gamma) == 0 && $(log roadmap ticked 'Gamma one') == 1 && $(log note created 'Gamma note') == 1 && $(log question created 'Gamma question') == 1 && $(log decision created 'Gamma decision') == 1 ]] && ok "drawn, ticked, written, asked, decided" || bad "log" "$(q "select what,did,title from \"Activity\" where \"userId\"='$UA' and title like 'Gamma%'")"
r=$(q "select string_agg(detail,'|' order by \"createdAt\") from \"Activity\" where \"userId\"='$UA' and did='deleted' and title in ('Beta','Gamma','Delta')"); [[ $r == 'Kept the roadmap, 1 note, 1 decision and 2 to-dos and questions|With everything in it|With everything in it|Kept 1 note and 1 decision' ]] && ok "a deletion says what was kept" || bad "kept" "$r"
get "$A" /activity >/dev/null; shows 'Deleted the project Gamma' && shows 'Ticked off Gamma one' && shows Today && ok "its page, after the project is gone" || bad "page" "$(text | head -c 600)"
get "$A" '/activity?what=decision' >/dev/null; shows 'Decided Gamma decision' && ! shows 'Ticked off' && ok "by kind" || bad "kind" ""
get "$A" "/activity?project=$T" >/dev/null; shows 'Zeta note' && ! shows 'Gamma note' && ok "by project" || bad "project" ""
get "$Bj" /activity >/dev/null; shows 'Nothing done yet' && ! has Gamma && ok "B sees only their own" || bad "B sees" ""
r=$(get "$D/none" /activity); [[ $r == "303 $B/login" ]] && ok "needs signing in" || bad "login" "$r"
r=$(get "$A" '/activity?what=x&project=1&after=2'); [[ $r == 200* ]] && ok "odd filters are ignored" || bad "odd" "$r"
n=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Beta note'")
for t in one two three; do act "$A" '/items?/sticky' "id=$n" "text=Typing $t" "color=blue" >/dev/null; done; r=$(log note edited 'Typing%'); [[ $r == 1 ]] && ok "typing is one entry" || bad "typing" "$r"
act "$A" '/items?/capture' "text=$(for i in 1 2 3 4 5 6 7; do echo "[] Many $i"; done)" >/dev/null; [[ $(log todo many '7 to-dos') == 1 && $(log todo created 'Many%') == 0 ]] && ok "a pasted list is one entry" || bad "many" ""
id=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Many 1'"); act "$A" '/items?/status' "id=$id" "status=DONE" "resolution=" >/dev/null; act "$A" '/items?/status' "id=$id" "status=OPEN" "resolution=" >/dev/null; act "$A" '/items?/move' "id=$id" "day=$TODAY" >/dev/null; act "$A" '/items?/delete' "id=$id" >/dev/null
[[ $(q "select string_agg(did,',' order by \"createdAt\") from \"Activity\" where \"refId\"='$id'") == 'done,reopened,moved,deleted' ]] && ok "finished, reopened, planned, deleted" || bad "item" "$(q "select string_agg(did,',' order by \"createdAt\") from \"Activity\" where \"refId\"='$id'")"
q "insert into \"Activity\"(id,\"userId\",what,did,title,\"createdAt\") select gen_random_uuid(),'$UA','note','created','Old '||g, now()-interval '40 days' from generate_series(1,150) g" >/dev/null
get "$A" '/activity?what=note' >/dev/null; h=$(grep -o 'after=[0-9a-f-]*' "$D/body" | head -1); n1=$(text | grep -o 'Old [0-9]*' | sort -u | wc -l); get "$A" "/activity?what=note&$h" >/dev/null; n2=$(text | grep -o 'Old [0-9]*' | sort -u | wc -l); [[ $((n1+n2)) == 150 && $n2 -gt 0 ]] && ok "older pages, none lost" || bad "older" "$n1 $n2 $h"
get "$A" /settings/export >/dev/null; r=$(act "$A" '/activity?/clear' 'confirm=0'); [[ $r == *failure* ]] && ok "clearing needs confirming" || bad "clear" "$r"
act "$A" '/activity?/clear' "confirm=1" >/dev/null; [[ $(q "select count(*) from \"Activity\" where \"userId\"='$UA'") == 0 && $(left Beta) == *'Beta todo'* ]] && ok "clearing it leaves everything else" || bad "cleared" ""

q "delete from \"User\" where id in ('$UA','$UB')" >/dev/null
[[ $(q "select count(*) from \"Activity\" where \"userId\"='$UA'") == 0 ]] && ok "it goes with the account" || bad "cleanup" ""
summary
