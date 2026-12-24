#!/usr/bin/env bash
# Account: profile, password (signs out other devices), sessions, rate limits
# kept in the database, and deleting the account with everything in it.
. "$(dirname "$0")/lib.sh"
A2="$D/a2.jar"; EM="acct-$TS@example.com"; EM2="acct-new-$TS@example.com"

post "$A" /register "name=Acct A" "email=$EM" "password=password123" >/dev/null
post "$Bj" /register "name=Acct B" "email=acct-b-$TS@example.com" "password=password123" >/dev/null
post "$A2" /login "email=$EM" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='$EM'")

echo "== sessions"
r=$(get "$A" /account); [[ $r == 200* ]] && shows 'Where you are signed in' && shows 'This device' && ok "account page" || bad "page" "$r"
[[ $(q "select count(*) from \"Session\" where \"userId\"='$UA' and \"userAgent\" like 'curl/%'") == 2 ]] && ok "device saved per session" || bad "ua" ""
shows 'Sign out of 1 other device' && ok "other device listed" || bad "others" ""

echo "== profile"
r=$(act "$A" '/account?/profile' "name=Acct Renamed" "email=$EM"); [[ $r == *'"type":"success"'* ]] && [[ $(q "select name from \"User\" where id='$UA'") == 'Acct Renamed' ]] && ok "rename" || bad "rename" "$r"
r=$(act "$A" '/account?/profile' "name=Acct A" "email=$EM2"); [[ $r == *'"status":400'* && $r == *'needPassword'* ]] && ok "new email needs the password" || bad "email no pw" "$r"
r=$(act "$A" '/account?/profile' "name=Acct A" "email=$EM2" "currentPassword=nope-nope"); [[ $r == *'not right'* ]] && ok "wrong password refused" || bad "email wrong pw" "$r"
r=$(act "$A" '/account?/profile' "name=Acct A" "email=acct-b-$TS@example.com" "currentPassword=password123"); [[ $r == *'already used'* ]] && ok "taken email refused" || bad "taken" "$r"
r=$(act "$A" '/account?/profile' "name=Acct A" "email=$EM2" "currentPassword=password123"); [[ $r == *'"type":"success"'* ]] && [[ $(q "select email from \"User\" where id='$UA'") == "$EM2" ]] && ok "email changed" || bad "email" "$r"

echo "== password"
r=$(act "$A" '/account?/password' "currentPassword=wrong-one" "newPassword=newpassword1" "confirm=newpassword1"); [[ $r == *'not right'* ]] && ok "wrong current password" || bad "pw wrong" "$r"
r=$(act "$A" '/account?/password' "currentPassword=password123" "newPassword=newpassword1" "confirm=other-thing"); [[ $r == *"don"*"match"* ]] && ok "new passwords must match" || bad "mismatch" "$r"
r=$(act "$A" '/account?/password' "currentPassword=password123" "newPassword=newpassword1" "confirm=newpassword1"); [[ $r == *'"type":"success"'* && $r == *'signedOut'* ]] && ok "password changed" || bad "pw" "$r"
r=$(get "$A2" /today); [[ $r == 303*login* ]] && ok "other device signed out" || bad "a2 still in" "$r"
r=$(get "$A" /today); [[ $r == 200* ]] && ok "this device stays in" || bad "a out" "$r"
r=$(post "$A2" /login "email=$EM2" "password=newpassword1"); [[ $r == 303*today* ]] && ok "log in with the new password" || bad "login new" "$r"

echo "== sign out a device"
get "$A" /account >/dev/null
H=$(grep -o 'handle:"[0-9a-f]\{16\}",userAgent:"[^"]*",createdAt:[^,]*,lastSeenAt:[^,]*,current:false' "$D/body" | head -1 | sed 's/handle:"\([0-9a-f]*\)".*/\1/')
[[ -n $H ]] && ok "sessions have short handles" || bad "handle" "$(grep -o 'handle[^,]*' "$D/body" | head -2)"
r=$(act "$Bj" '/account?/revoke' "handle=$H"); [[ $r == *'"status":404'* ]] && ok "someone else can't sign you out" || bad "other revoke" "$r"
r=$(act "$A" '/account?/revoke' "handle=$H"); [[ $r == *'"type":"success"'* ]] && ok "sign out a device" || bad "revoke" "$r"
r=$(get "$A2" /today); [[ $r == 303*login* ]] && ok "that device is out" || bad "a2 in" "$r"
r=$(act "$A" '/account?/revoke' "handle=zz"); [[ $r == *'"status":404'* ]] && ok "bad handle: 404" || bad "bad handle" "$r"

echo "== rate limits"
C="$D/c.jar" # a fresh, signed-out browser
for i in $(seq 1 10); do post "$C" /login "email=$EM2" "password=wrong-pass-$i" >/dev/null; done
r=$(post "$C" /login "email=$EM2" "password=newpassword1"); [[ $r == 429* ]] && grep -q 'Too many wrong passwords' "$D/body" && ok "locked after 10 wrong passwords" || bad "lockout" "$r"
q "delete from \"RateLimit\" where key='login:fail:$EM2'" >/dev/null
r=$(post "$C" /login "email=$EM2" "password=newpassword1"); [[ $r == 303* ]] && ok "unlocks when the window ends" || bad "unlock" "$r"
act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-opus-5-5" "key=sk-ant-test-$TS-abcdWXYZ" >/dev/null
q "insert into \"RateLimit\" (key, count, \"resetAt\") values ('ai:day:$UA:$(date -u +%F)', 300, now() at time zone 'utc' + interval '1 day')" >/dev/null
r=$(curl -s -b "$A" -H "Origin: $B" -H 'content-type: application/json' -d '{"text":"buy milk"}' "$B/ai/capture")
[[ $r == *'daily limit'* ]] && ok "AI daily limit from the database" || bad "ai limit" "$r"
get "$A" /account >/dev/null; shows '301 of 300' && ok "usage shows AI requests" || bad "usage" "$(text | grep -o 'AI requests today [^ ]* [^ ]* [^ ]*')"

echo "== delete account"
act "$A" '/items?/capture' "text=Something to lose" >/dev/null
r=$(act "$A" '/account?/deleteAccount' "password=wrong-one"); [[ $r == *'not right'* ]] && ok "needs the password" || bad "delete wrong" "$r"
r=$(post "$A" '/account?/deleteAccount' "password=newpassword1"); [[ $r == 303*register?deleted=1 ]] && ok "delete" || bad "delete" "$r"
[[ $(q "select count(*) from \"User\" where id='$UA'")$(q "select count(*) from \"Item\" where \"userId\"='$UA'")$(q "select count(*) from \"Session\" where \"userId\"='$UA'") == 000 ]] && ok "account, lines and sessions gone" || bad "leftovers" ""
r=$(get "$A" /today); [[ $r == 303*login* ]] && ok "signed out" || bad "still in" "$r"
get "$A" '/register?deleted=1' >/dev/null; shows 'has been deleted' && ok "says it's deleted" || bad "notice" ""
[[ $(q "select count(*) from \"User\" where email='acct-b-$TS@example.com'") == 1 ]] && ok "other accounts untouched" || bad "b gone" ""

echo "== at the same moment"
for i in 1 2 3 4; do curl -s -o /dev/null -w '%{http_code}\n' -H "Origin: $B" -H 'accept: text/html' --data "name=R&email=race-$TS@example.com&password=password123" "$B/register" >"$D/r$i" & done; wait
r=$(cat "$D"/r[1-4] | sort | tr '\n' ' '); [[ $r == '303 400 400 400 ' ]] && ok "registering twice: a message, not an error" || bad "register race" "$r"
post "$D/x.jar" /login "email=race-$TS@example.com" "password=password123" >/dev/null
q "update \"Session\" set \"expiresAt\"=now() - interval '1 day' where \"userId\"=(select id from \"User\" where email='race-$TS@example.com')" >/dev/null
for i in 1 2 3 4 5; do curl -s -o /dev/null -w '%{http_code}\n' -b "$D/x.jar" "$B/today" >"$D/s$i" & done; wait
r=$(cat "$D"/s[1-5] | sort -u | tr '\n' ' '); [[ $r == '303 ' ]] && ok "an expired session leads to the login" || bad "expired" "$r"

summary
