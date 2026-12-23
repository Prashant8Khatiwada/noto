#!/usr/bin/env bash
# Project timeline, replies, note conversion, decisions (incl. closing loops), next-step history.
. "$(dirname "$0")/lib.sh"

echo "== setup"
post "$A" /register "name=Timeline A" "email=tl-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Timeline B" "email=tl-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='tl-$TS@example.com'")
UB=$(q "select id from \"User\" where email='tl-b-$TS@example.com'")
post "$A" '/projects?/create' "title=Flat hunt" "kind=PERSONAL" >/dev/null
post "$Bj" '/projects?/create' "title=B project" "kind=PROJECT" >/dev/null
PA=$(q "select id from \"Thread\" where \"userId\"='$UA'")
PB=$(q "select id from \"Thread\" where \"userId\"='$UB'")
id() { q "select id from \"Item\" where \"userId\"='$UA' and body='$1'"; }
[[ -n $PA && -n $PB ]] && ok "two users, one project each" || bad "setup" ""

act "$A" '/items?/capture' "text=Saw a flat in Kreuzberg" "threadId=$PA" >/dev/null
act "$A" '/items?/capture' "text=? Kreuzberg or Mitte" "threadId=$PA" >/dev/null
act "$A" '/items?/capture' "text=? Is a deposit of 3 months normal" "threadId=$PA" >/dev/null
act "$A" '/items?/capture' "text=[] Ask about parking" "threadId=$PA" >/dev/null
NOTE=$(id 'Saw a flat in Kreuzberg'); Q1=$(id 'Kreuzberg or Mitte'); Q2=$(id 'Is a deposit of 3 months normal'); TODO=$(id 'Ask about parking')

echo "== replies"
r=$(act "$A" '/items?/reply' "parentId=$NOTE" "body=Landlord called back: available from March")
[[ $r == *'"type":"success"'* ]] && ok "reply to a note" || bad "reply" "$r"
r=$(q "select type||'|'||coalesce(status::text,'-')||'|'||\"threadId\"||'|'||day from \"Item\" where \"parentId\"='$NOTE'")
[[ $r == "NOTE|-|$PA|$TODAY" ]] && ok "reply is a note in the same project, dated today" || bad "reply fields" "$r"
act "$A" '/items?/reply' "parentId=$Q1" "body=Leaning Kreuzberg" >/dev/null
[[ $(q "select count(*) from \"Item\" where \"parentId\"='$Q1' and type='NOTE'") == 1 ]] && ok "reply to a question" || bad "reply loop" ""
REPLY=$(q "select id from \"Item\" where \"parentId\"='$NOTE'")
r=$(act "$A" '/items?/reply' "parentId=$REPLY" "body=nested")
[[ $r == *'"status":404'* ]] && ok "no replies to replies" || bad "nested reply" "$r"
r=$(act "$Bj" '/items?/reply' "parentId=$NOTE" "body=evil")
[[ $r == *'"status":404'* ]] && ok "B can't reply to A's line" || bad "B reply" "$r"
r=$(act "$A" '/items?/reply' "parentId=$NOTE" "body=  ")
[[ $r == *'"status":400'* ]] && ok "empty reply refused" || bad "empty reply" "$r"
get "$A" /today >/dev/null
n=$(text | grep -o 'Landlord called back' | wc -l | tr -d ' ')
[[ $n == 1 ]] && ok "reply shows once, under its line (not as its own line)" || bad "reply on today" "$n times"
get "$A" /projects/flat-hunt >/dev/null
shows 'Landlord called back: available from March' && ok "reply shown under its line on the project" || bad "reply on project" ""
get "$A" /projects >/dev/null
shows '3 open' && shows '1 note' && ok "replies don't count as notes" || bad "counts" "$(text | grep -oE '[0-9]+ open loops?[^A-Z]{0,20}' | head -1)"

echo "== turn a note into a to-do or question"
act "$A" '/items?/capture' "text=Maybe check the energy rating" "threadId=$PA" >/dev/null
ER=$(id 'Maybe check the energy rating')
act "$A" '/items?/convert' "id=$ER" "type=TODO" >/dev/null
[[ $(q "select type||'|'||status from \"Item\" where id='$ER'") == "TODO|OPEN" ]] && ok "note -> to-do" || bad "convert todo" ""
r=$(act "$A" '/items?/convert' "id=$ER" "type=LOOP")
[[ $r == *'"status":404'* ]] && ok "only notes convert" || bad "convert non-note" "$r"
act "$A" '/items?/capture' "text=Heating costs unclear" >/dev/null
HC=$(id 'Heating costs unclear')
act "$A" '/items?/convert' "id=$HC" "type=LOOP" >/dev/null
[[ $(q "select type||'|'||status from \"Item\" where id='$HC'") == "LOOP|OPEN" ]] && ok "note -> open question" || bad "convert loop" ""
r=$(act "$Bj" '/items?/convert' "id=$NOTE" "type=TODO")
[[ $r == *'"status":404'* ]] && ok "B can't convert A's note" || bad "B convert" "$r"

echo "== decisions that close loops"
curl -s -b "$A" "$B/items/open?threadId=$PA" -o "$D/open.json"
grep -q "Kreuzberg or Mitte" "$D/open.json" && grep -q "Ask about parking" "$D/open.json" && ! grep -q "Saw a flat" "$D/open.json" \
  && ok "dialog lists the project's open loops (not notes)" || bad "open list" "$(head -c 200 "$D/open.json")"
r=$(curl -s -b "$Bj" "$B/items/open?threadId=$PA")
[[ $r == "[]" ]] && ok "B gets nothing for A's project" || bad "B open list" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/items/open?threadId=$PA")
[[ $r == 401 ]] && ok "logged out: 401" || bad "anon open list" "$r"

r=$(act "$A" '/items?/decide' "decision=Rent in Kreuzberg" "reasoning=Shorter commute, cheaper" "threadId=$PA" "closes=$Q1" "closes=$TODO")
[[ $r == *'"type":"success"'* && $r == *'"closed",2'* || $r == *'closed'*'2'* ]] && ok "decision recorded, 2 loops closed" || bad "decide" "$r"
DEC=$(q "select id from \"Decision\" where \"userId\"='$UA' and decision='Rent in Kreuzberg'")
[[ $(q "select title from \"Decision\" where id='$DEC'") == "Rent in Kreuzberg" ]] && ok "title taken from the decision when empty" || bad "auto title" ""
r=$(q "select string_agg(status||':'||coalesce(\"closedByDecisionId\"::text,'-'), ',') from \"Item\" where id in ('$Q1','$TODO')")
[[ $r == "DONE:$DEC,DONE:$DEC" ]] && ok "both loops closed and linked to the decision" || bad "closed links" "$r"
[[ $(q "select status from \"Item\" where id='$Q2'") == OPEN ]] && ok "unticked loop stays open" || bad "unticked" ""

BITEM=$(q "insert into \"Item\" (id,\"userId\",type,status,body,day,\"updatedAt\") values (gen_random_uuid(),'$UB','LOOP','OPEN','B question','$TODAY',now()) returning id" | head -1)
act "$A" '/items?/decide' "decision=Sneaky" "reasoning=x" "closes=$BITEM" >/dev/null
[[ $(q "select status from \"Item\" where id='$BITEM'") == OPEN ]] && ok "a decision can't close another user's loop" || bad "cross-user close" ""
r=$(act "$A" '/items?/decide' "decision=Into B" "reasoning=x" "threadId=$PB")
[[ $r == *'"status":404'* ]] && ok "can't decide into another user's project" || bad "cross-user decide" "$r"
r=$(act "$A" '/items?/decide' "decision=" "reasoning=x")
[[ $r == *'"status":400'* && $r == *'What did you decide'* ]] && ok "decision text required" || bad "required" "$r"
r=$(act "$A" '/items?/decide' "decision=x" "reasoning=y" "closes=not-a-uuid")
[[ $r == *'"status":400'* ]] && ok "bad loop id refused" || bad "bad closes" "$r"

act "$A" '/items?/status' "id=$Q1" "status=OPEN" >/dev/null
[[ $(q "select coalesce(\"closedByDecisionId\"::text,'none') from \"Item\" where id='$Q1'") == none ]] && ok "reopening unlinks it from the decision" || bad "reopen unlink" ""
r=$(act "$A" '/items?/status' "id=$Q1" "status=DONE")
[[ $r == *'Write the answer first'* && $(q "select status from \"Item\" where id='$Q1'") == OPEN ]] && ok "a question can't close without an answer" || bad "unanswered" "$r"
act "$A" '/items?/status' "id=$Q1" "status=DONE" "resolution=Kreuzberg" >/dev/null
q "update \"Item\" set \"closedByDecisionId\"='$DEC' where id='$Q1'" >/dev/null

get "$A" "/decisions/$DEC" >/dev/null
shows 'Settled these open loops' && shows 'Kreuzberg or Mitte' && shows 'Ask about parking' && ok "decision page lists what it settled" || bad "decision page" ""
get "$A" /open-loops >/dev/null
! shows 'Kreuzberg or Mitte' && shows 'Is a deposit of 3 months normal' && ok "settled loops leave Open loops" || bad "open loops" ""
get "$A" '/open-loops?show=DONE' >/dev/null
shows 'settled by: Rent in Kreuzberg' && ok "closed loop says what settled it" || bad "settled by" ""

echo "== next-step history"
post "$A" '/projects/flat-hunt?/setNextStep' "nextStep=Book a viewing" >/dev/null
post "$A" '/projects/flat-hunt?/setNextStep' "nextStep=Book a viewing" >/dev/null
post "$A" '/projects/flat-hunt?/setNextStep' "nextStep=Sign the lease" >/dev/null
post "$A" '/projects/flat-hunt?/setNextStep' "nextStep=" >/dev/null
r=$(q "select string_agg(coalesce(text,'(cleared)'), ' > ' order by \"createdAt\") from \"ThreadEvent\" where \"threadId\"='$PA'")
[[ $r == "Book a viewing > Sign the lease > (cleared)" ]] && ok "each change recorded once, including clearing" || bad "history" "$r"
r=$(post "$Bj" '/projects/flat-hunt?/setNextStep' "nextStep=hacked")
[[ $(q "select count(*) from \"ThreadEvent\" where text='hacked'") == 0 ]] && ok "B can't set A's next step" || bad "B next step" "$r"

echo "== the timeline"
get "$A" /projects/flat-hunt >/dev/null
for t in 'Saw a flat in Kreuzberg' 'Decided' 'Rent in Kreuzberg' 'Settled: Kreuzberg or Mitte' 'Next step: Sign the lease' 'Next step cleared' 'Project started'; do
  shows "$t" && ok "timeline shows: $t" || bad "timeline missing" "$t"
done
first=$(pos 'Project started'); dec=$(pos 'Rent in Kreuzberg')
[[ -n $first && -n $dec && $first -lt $dec ]] && ok "oldest first: 'Project started' at the top" || bad "asc order" "$first $dec"
get "$A" '/projects/flat-hunt?order=desc' >/dev/null
first=$(pos 'Project started'); dec=$(pos 'Rent in Kreuzberg')
[[ -n $first && -n $dec && $first -gt $dec ]] && ok "?order=desc puts the newest first" || bad "desc order" "$first $dec"
act "$A" '/items?/status' "id=$Q2" "status=DONE" "resolution=Yes, standard in Berlin" >/dev/null
get "$A" /projects/flat-hunt >/dev/null
n=$(text | grep -o 'Is a deposit of 3 months normal' | wc -l | tr -d ' ')
[[ $n == 1 ]] && shows 'Answered' && shows 'Answer: Yes, standard in Berlin' && ok "an answered line shows once, with its outcome" || bad "answered line" "$n times"
get "$Bj" /projects/flat-hunt >/dev/null
r=$(get "$Bj" /projects/flat-hunt); [[ $r == 404* ]] && ok "B gets 404 for A's project" || bad "B project" "$r"

echo "== decisions log (create, edit, consequences, supersede, reverse)"
post "$A" '/decisions?/create' "title=Use Postgres" "decision=Postgres over SQLite" "reasoning=Concurrency" "threadId=$PA" >/dev/null
PG=$(q "select id from \"Decision\" where \"userId\"='$UA' and title='Use Postgres'")
[[ -n $PG ]] && ok "create from the Decisions page" || bad "create" ""
post "$A" "/decisions/$PG?/update" "title=Use PostgreSQL" "decision=Postgres over SQLite" "reasoning=Concurrency and FTS" "threadId=$PA" >/dev/null
[[ $(q "select title||'|'||reasoning from \"Decision\" where id='$PG'") == "Use PostgreSQL|Concurrency and FTS" ]] && ok "edit" || bad "edit" ""
post "$A" "/decisions/$PG?/consequences" "consequences=Worked well" >/dev/null
[[ $(q "select consequences from \"Decision\" where id='$PG'") == "Worked well" ]] && ok "how it turned out" || bad "consequences" ""
r=$(post "$A" "/decisions/$PG?/supersede" "decision=Postgres 17 with pgvector" "reasoning=Need embeddings" "threadId=$PA")
NEW=$(q "select id from \"Decision\" where \"userId\"='$UA' and decision='Postgres 17 with pgvector'")
[[ $r == "303 $B/decisions/$NEW" && $(q "select status||'|'||\"supersededById\" from \"Decision\" where id='$PG'") == "SUPERSEDED|$NEW" ]] \
  && ok "supersede: old one points at the new one" || bad "supersede" "$r"
post "$A" "/decisions/$NEW?/reverse" "confirm=1" >/dev/null
[[ $(q "select status from \"Decision\" where id='$NEW'") == REVERSED ]] && ok "reverse" || bad "reverse" ""
r=$(post "$Bj" "/decisions/$PG?/update" "title=hacked" "decision=x" "reasoning=y")
[[ $(q "select title from \"Decision\" where id='$PG'") == "Use PostgreSQL" ]] && ok "B can't edit A's decision" || bad "B edit" "$r"
r=$(get "$Bj" "/decisions/$PG"); [[ $r == 404* ]] && ok "B can't see A's decision" || bad "B view" "$r"
r=$(get "$A" "/decisions/not-a-uuid"); [[ $r == 404* ]] && ok "bad id: 404" || bad "bad id" "$r"

summary
