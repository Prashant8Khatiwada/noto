#!/usr/bin/env bash
# Reminders: settings saved with your time zone, digest preview (escaped),
# the browser-nudge summary, and the cron endpoint locked without its secret.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Rem A" "email=rem-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Rem B" "email=rem-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='rem-$TS@example.com'")
printf 'localhost\tFALSE\t/\tFALSE\t0\ttz\tAsia/Kathmandu\n' >> "$A"

echo "== settings"
r=$(get "$A" "/settings?section=reminders"); [[ $r == 200* ]] && shows 'Reminders' && shows 'Email me a daily digest' && ok "reminders card" || bad "card" "$r"
r=$(act "$A" '/settings?/saveReminders' "emailDigest=on" "digestHour=7"); [[ $r == *'"type":"success"'* ]] && ok "save" || bad "save" "$r"
[[ $(q "select \"emailDigest\"::text||','||\"digestHour\"||','||\"timeZone\" from \"ReminderSetting\" where \"userId\"='$UA'") == 'true,7,Asia/Kathmandu' ]] && ok "saved with your time zone" || bad "row" "$(q "select * from \"ReminderSetting\" where \"userId\"='$UA'")"
r=$(act "$A" '/settings?/saveReminders' "digestHour=31"); [[ $r == *'"status":400'* ]] && ok "bad hour refused" || bad "hour" "$r"
act "$A" '/settings?/saveReminders' "digestHour=9" >/dev/null
[[ $(q "select \"emailDigest\"::text from \"ReminderSetting\" where \"userId\"='$UA'") == false ]] && ok "turn off" || bad "off" ""
r=$(act "$A" '/settings?/sendDigest' 'x=1'); [[ $r == *'"status":400'* && $r == *'not set up'* ]] && ok "send now says email isn't set up" || bad "send" "$r"

echo "== digest"
act "$A" '/items?/capture' "text=[] Pay <script>alert(1)</script> bill @today
? Did the deposit come back @today" >/dev/null
r=$(curl -s -o "$D/body" -w '%{http_code}|%header{content-security-policy}' -b "$A" "$B/settings/digest")
[[ $r == 200*sandbox* ]] && ok "preview, sandboxed" || bad "preview" "$r"
grep -q '&lt;script&gt;' "$D/body" && ! grep -q '<script>alert' "$D/body" && ok "your text is escaped" || bad "escape" ""
grep -q 'Did the deposit come back' "$D/body" && grep -q '2 things for today' "$D/body" && ok "lists today" || bad "content" "$(grep -o 'things for today' "$D/body")"
r=$(curl -s -b "$A" "$B/reminders"); [[ $r == *'"count":2'* && $r == *'2 things for today'* ]] && ok "nudge summary" || bad "summary" "$r"
r=$(curl -s -b "$Bj" "$B/reminders"); [[ $r == *'"count":0'* ]] && ok "others see their own" || bad "other" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/reminders"); [[ $r == 303 ]] && ok "logged out: redirect" || bad "anon" "$r"

echo "== the week"
r=$(act "$A" '/settings?/saveReminders' "digestHour=9" "weekEmail=on" "weekDay=5"); [[ $(q "select \"weekEmail\"::text||\"weekDay\" from \"ReminderSetting\" where \"userId\"='$UA'") == true5 ]] && ok "switched on, on a Friday" || bad "week on" "$r"
r=$(act "$A" '/settings?/saveReminders' "digestHour=9" "weekDay=7"); [[ $r == *'"status":400'* ]] && ok "there is no eighth day" || bad "day 7" "$r"
r=$(get "$Bj" /today/week); [[ $r == 200* ]] && shows 'A quiet week' && ok "a quiet one" || bad "quiet" "$r"
act "$A" '/projects?/create' "title=Weekly" "kind=PROJECT" >/dev/null; P=$(q "select id from \"Thread\" where \"userId\"='$UA'")
post "$A" '/roadmap/edit?/save' "data={\"title\":\"Weekly\",\"description\":\"\",\"threadId\":\"$P\",\"version\":\"\",\"seen\":[],\"lines\":[{\"level\":0,\"title\":\"Reached <i>it</i>\",\"note\":\"\"},{\"level\":0,\"title\":\"Long ago\",\"note\":\"\"},{\"level\":0,\"title\":\"Comes next\",\"note\":\"\"}]}" >/dev/null
for w in Reached 'Long ago'; do act "$A" '/items?/status' "id=$(q "select id from \"Item\" where \"userId\"='$UA' and body like '$w%'")" "status=DONE" "resolution=" >/dev/null; done
q "update \"Item\" set \"closedAt\"=now()-interval '9 days' where \"userId\"='$UA' and body='Long ago'" >/dev/null
act "$A" '/items?/status' "id=$(q "select id from \"Item\" where \"userId\"='$UA' and type='LOOP'")" "status=DONE" "resolution=It did, on Friday" >/dev/null
r=$(get "$A" /today/week); [[ $r == 200* ]] && shows '1 stop reached' && shows 'Next: Comes next' && shows 'It did, on Friday' && ok "roads, and what was found out" || bad "page" "$r"
! shows 'Long ago' && ok "nothing older" || bad "older" ""
get "$A" "/today/week?to=$(day -7)" >/dev/null; shows 'Long ago' && ! shows 'Reached' && ok "the week before has it" || bad "before" ""
r=$(get "$A" "/today/week?to=2027-02-31"); [[ $r == 200* ]] && ok "odd days" || bad "odd" "$r"
get "$A" "/settings/digest?week" >/dev/null; has '&#60;i&#62;' || has '&lt;i&gt;'; [[ $? == 0 ]] && ! has '<i>it' && has '1 stop reached' && ok "the email says the same, escaped" || bad "email" ""
act "$A" '/settings?/saveReminders' "digestHour=9" "weekDay=$(TZ=Asia/Kathmandu date +%w)" >/dev/null; get "$A" /today >/dev/null; shows 'Look back at it' && ok "Today says so on its day" || bad "today line" ""

echo "== cron"
r=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/cron/digest"); [[ $r == 401 ]] && ok "no secret: 401" || bad "cron anon" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Authorization: Bearer wrong' "$B/cron/digest"); [[ $r == 401 ]] && ok "wrong secret: 401" || bad "cron wrong" "$r"

summary
