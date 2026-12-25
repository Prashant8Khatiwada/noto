#!/usr/bin/env bash
# Forgotten passwords: the link works once, for an hour, and gives nothing away.
. "$(dirname "$0")/lib.sh"
E1="rs-a-$TS@example.com"
post "$A" /register "name=Rs A" "email=$E1" "password=password123" >/dev/null
post "$Bj" /register "name=Rs B" "email=rs-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='$E1'"); C="$D/c.jar"; N="$D/n.jar"
sha() { printf %s "$1" | shasum -a 256 | cut -d' ' -f1; }
link() { q "insert into \"PasswordReset\" (id,\"userId\",\"expiresAt\") values ('$(sha "$1")','$UA',now() at time zone 'utc' + interval '$2')" >/dev/null; }

get "$N" /login >/dev/null; shows 'Forgot your password?' && ok "offered at the login" || bad "link" ""
r1=$(act "$N" /forgot "email=$E1"); r2=$(act "$N" /forgot "email=nobody-$TS@example.com")
[[ ${r1//$E1/X} == "${r2//nobody-$TS@example.com/X}" && $r1 == *'"type":"success"'* ]] && ok "the same answer with and without an account" || bad "TELLS WHO HAS AN ACCOUNT" "$r1 / $r2"
for i in 1 2 3 4 5 6 7 8 9 10; do [[ $(q "select count(*) from \"PasswordReset\" where \"userId\"='$UA'") == 1 ]] && break; sleep 0.5; done
[[ $(q "select count(*) from \"PasswordReset\" where \"userId\"='$UA'") == 1 ]] && ok "a link is made at once" || bad "job" ""
q "select payload::text from \"Job\" where type='reset-email' and payload->>'email'='$E1'" | grep -qv token && ok "its secret isn't in the queue" || bad "SECRET IN QUEUE" ""
for i in 1 2 3; do act "$N" /forgot "email=$E1" >/dev/null; done
[[ $(q "select count(*) from \"Job\" where type='reset-email' and payload->>'email'='$E1'") == 3 ]] && ok "three emails an hour at most" || bad "flood" ""

r=$(get "$N" "/reset/wrong-$TS"); shows 'doesn’t work any more' && ok "a made-up link" || bad "made up" "$r"
link "old-$TS" '-1 minute'; r=$(act "$N" "/reset/old-$TS" password=newpassword1 confirm=newpassword1); [[ $r == *410* ]] && ok "an old link" || bad "OLD LINK WORKS" "$r"
link "good-$TS" '1 hour'; link "other-$TS" '1 hour'
get "$N" "/reset/good-$TS" >/dev/null; shows 'Choose a new password' && ok "a good link" || bad "form" ""
H=$(curl -s -D - -o /dev/null "$B/reset/good-$TS"); [[ $H == *same-origin* && $H == *no-store* && $H == *noindex* ]] && ok "its address isn't passed on" || bad "headers" "$H"
r=$(act "$N" "/reset/good-$TS" password=short confirm=short); [[ $r == *'At least 8'* ]] && ok "too short" || bad "short" "$r"
r=$(act "$N" "/reset/good-$TS" password=newpassword1 confirm=newpassword2); [[ $r == *'match'* ]] && ok "not the same twice" || bad "confirm" "$r"
for i in $(seq 10); do act "$C" /login "email=$E1" password=wrong-password >/dev/null; done
r=$(act "$N" "/reset/good-$TS" password=newpassword1 confirm=newpassword1); [[ $r == *redirect* && $(get "$N" /today) == 200* ]] && ok "saved and signed in" || bad "reset" "$r"
[[ $(get "$A" /today) == 303* ]] && ok "signed out everywhere else" || bad "OLD SESSION LIVES" ""
[[ $(get "$Bj" /today) == 200* ]] && ok "nobody else is" || bad "others" ""
r=$(act "$C" "/reset/good-$TS" password=newpassword3 confirm=newpassword3); [[ $r == *410* ]] && ok "works once" || bad "USED TWICE" "$r"
r=$(act "$C" "/reset/other-$TS" password=newpassword3 confirm=newpassword3); [[ $r == *410* ]] && ok "and ends the other links" || bad "OTHER LINK" "$r"
r=$(act "$C" /login "email=$E1" password=password123); [[ $r != *redirect* ]] && ok "the old password is gone" || bad "OLD PASSWORD" "$r"
r=$(act "$C" /login "email=$E1" password=newpassword1); [[ $r == *redirect* ]] && ok "the new one works, wrong tries forgotten" || bad "login" "$r"
link "late-$TS" '1 hour'; act "$C" '/account?/password' currentPassword=newpassword1 newPassword=newpassword4 confirm=newpassword4 >/dev/null
[[ $(q "select count(*) from \"PasswordReset\" where \"userId\"='$UA'") == 0 ]] && ok "changed in Account: links end" || bad "late link" ""
summary
