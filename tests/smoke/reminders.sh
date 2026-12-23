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

echo "== cron"
r=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/cron/digest"); [[ $r == 401 ]] && ok "no secret: 401" || bad "cron anon" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Authorization: Bearer wrong' "$B/cron/digest"); [[ $r == 401 ]] && ok "wrong secret: 401" || bad "cron wrong" "$r"

summary
