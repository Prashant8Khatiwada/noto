#!/usr/bin/env bash
# Phase B checks: the day page, rollover, other days, capture onto a day, filing into projects.
. "$(dirname "$0")/lib.sh"
YESTERDAY=$(day -1); EARLIER=$(day -3); FUTURE=$(day +5)
ins() { local st=NULL; [[ -n $2 ]] && st="'$2'"
  q "insert into \"Item\" (id,\"userId\",type,status,body,day,\"updatedAt\") values (gen_random_uuid(),'$UA','$1',$st,'$3','$4',now())" >/dev/null; }

echo "== setup"
post "$A" /register "name=Day Tester" "email=pb-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Other" "email=pb-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='pb-$TS@example.com'")
get "$A" /today >/dev/null
has 'Welcome to Sketchroad' && ok "new account sees the welcome card" || bad "welcome" "missing"

act "$A" '/items?/capture' "text=First thing today" >/dev/null
sleep 1
act "$A" '/items?/capture' "text=[] Second thing today" >/dev/null
get "$A" /today >/dev/null
! has 'Welcome to Sketchroad' && ok "welcome gone once something is written" || bad "welcome stays" ""
a=$(pos 'First thing today'); b=$(pos 'Second thing today')
[[ -n $a && -n $b && $a -lt $b ]] && ok "today's lines in the order written" || bad "order" "$a $b"
shows '1 note · 1 open' && ok "day summary" || bad "summary" "$(text | grep -oE '[0-9]+ notes?[^A-Z]{0,30}' | head -1)"
! has 'Still open from earlier days' && ok "no carry-over section when nothing is carried" || bad "empty carried" "shown"

echo "== rollover"
ins TODO OPEN 'Old open to-do' "$EARLIER"
ins TODO DONE 'Old done to-do' "$EARLIER"
ins NOTE "" 'Old note' "$EARLIER"
ins LOOP OPEN 'Old open question' "$YESTERDAY"
get "$A" /today >/dev/null
has 'Still open from earlier days' && ok "carry-over section on today" || bad "carried section" "missing"
has 'Old open to-do' && has 'Old open question' && ok "open to-do and question roll over" || bad "roll over" ""
! shows 'Old done to-do' && ! shows 'Old note' && ok "done items and notes don't roll over" || bad "done/note rolled" ""
c=$(pos 'Still open from earlier days'); t=$(pos 'First thing today')
[[ $c -lt $t ]] && ok "carried items shown above today's" || bad "carried position" "$c $t"
has 'from Yesterday' && ok "labelled 'from Yesterday'" || bad "from label" "$(text | grep -oE 'from [A-Za-z]+' | head -3 | tr '\n' ,)"

echo "== other days"
get "$A" "/today?day=$EARLIER" >/dev/null
has 'Old open to-do' && has 'Old done to-do' && has 'Old note' && ok "a past day shows everything written for it" || bad "past day" ""
! shows 'First thing today' && ok "past day doesn't show today's lines" || bad "past day leak" ""
! has 'Still open from earlier days' && ! has 'Next steps' && ok "no carry-over or next steps on other days" || bad "other day extras" ""
has '3 days ago' && ok "relative label" || bad "relative" "$(text | grep -oE '[0-9]+ days ago' | head -1)"
has "?day=$(day -4)" && has "?day=$(day -2)" && ok "previous/next day links" || bad "nav links" ""
get "$A" "/today?day=$FUTURE" >/dev/null
has 'In 5 days' && has 'Nothing planned yet' && ok "future day, empty state" || bad "future" ""
get "$A" '/today?day=2027-02-30' >/dev/null
has 'First thing today' && ok "invalid ?day falls back to today" || bad "bad day" ""

echo "== capture onto the day you're viewing"
act "$A" '/items?/capture' "text=Planned for later" "day=$FUTURE" >/dev/null
[[ $(q "select day from \"Item\" where \"userId\"='$UA' and body='Planned for later'") == "$FUTURE" ]] && ok "line goes on the viewed day" || bad "capture day" ""
act "$A" '/items?/capture' "text=[] Explicit date wins @tomorrow" "day=$FUTURE" >/dev/null
[[ $(q "select day from \"Item\" where \"userId\"='$UA' and body='Explicit date wins'") == "$(day +1)" ]] && ok "@date in the text beats the page's day" || bad "explicit date" ""
act "$A" '/items?/capture' "text=Junk day param" "day=banana" >/dev/null
[[ $(q "select day from \"Item\" where \"userId\"='$UA' and body='Junk day param'") == "$TODAY" ]] && ok "junk day ignored: goes on today" || bad "junk day" ""
get "$A" "/today?day=$FUTURE" >/dev/null
has 'Planned for later' && ok "future day page shows it" || bad "future page" ""

echo "== file into a project"
post "$A" '/projects?/create' "title=Berlin" "kind=PERSONAL" >/dev/null
post "$Bj" '/projects?/create' "title=Not yours" "kind=PROJECT" >/dev/null
PA=$(q "select id from \"Thread\" where \"userId\"='$UA'")
PB=$(q "select t.id from \"Thread\" t join \"User\" u on u.id=t.\"userId\" where u.email='pb-b-$TS@example.com'")
act "$A" '/items?/capture' "text=[] Docs
  passport
  photo" >/dev/null
DOCS=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Docs'")
r=$(act "$A" '/items?/file' "id=$DOCS" "threadId=$PA")
[[ $r == *'"type":"success"'* ]] && ok "file into a project" || bad "file" "$r"
[[ $(q "select count(*) from \"Item\" where (id='$DOCS' or \"parentId\"='$DOCS') and \"threadId\"='$PA'") == 3 ]] && ok "steps follow" || bad "steps follow" ""
act "$A" '/items?/file' "id=$DOCS" "threadId=" >/dev/null
[[ $(q "select count(*) from \"Item\" where (id='$DOCS' or \"parentId\"='$DOCS') and \"threadId\" is null") == 3 ]] && ok "take out of the project" || bad "unfile" ""
r=$(act "$A" '/items?/file' "id=$DOCS" "threadId=$PB")
[[ $r == *'"status":404'* ]] && ok "can't file into another user's project" || bad "cross-user file" "$r"
r=$(act "$Bj" '/items?/file' "id=$DOCS" "threadId=$PB")
[[ $r == *'"status":404'* ]] && ok "B can't file A's item" || bad "B file" "$r"
STEP=$(q "select id from \"Item\" where \"parentId\"='$DOCS' limit 1")
r=$(act "$A" '/items?/file' "id=$STEP" "threadId=$PA")
[[ $r == *'"status":404'* ]] && ok "steps can't be filed on their own" || bad "file step" "$r"

echo "== next steps and quiet projects"
post "$A" '/projects/berlin?/setNextStep' "nextStep=Call the landlord" >/dev/null
post "$A" '/projects?/create' "title=No next step here" "kind=PROJECT" >/dev/null
get "$A" /today >/dev/null
has 'Call the landlord' && ok "next step on Today" || bad "next step" "missing"
! text | grep -qF 'No next step here' && ok "projects without a next step left out" || bad "no-next-step project" "$(sed 's/<!--[^>]*-->//g' "$D/body" | grep -oE '.{120}No next step here.{40}' | head -1)"
q "update \"Thread\" set \"lastActivityAt\"=now()-interval '10 days' where id='$PA'" >/dev/null
get "$A" /projects >/dev/null
{ has 'quiet since' || has 'Quiet since'; } && ok "quiet project marked on Projects" || bad "quiet" ""

echo "== revisit decisions"
post "$A" '/decisions?/create' "title=Old call" "decision=X over Y" "reasoning=because" "revisitAt=$YESTERDAY" >/dev/null
get "$A" /today >/dev/null
shows 'Decisions to revisit 1' && shows 'Old call' && ok "decision to revisit shown on Today" || bad "revisit" "$(text | grep -oE '[0-9]+ decisions? to revisit' | head -1)"

summary
