#!/usr/bin/env bash
# Sketchroad's own account: its roads carry a mark, and nobody else can use its name.
. "$(dirname "$0")/lib.sh"
E1="of-noto-$TS@example.com"; E2="of-b-$TS@example.com"
# the database of this test, whatever .env says
[[ -z "${DATABASE_URL:-}" && -f .env ]] && { set -a; . ./.env; set +a; }
export DATABASE_URL="${DATABASE_URL%/*}/$DB" APP_URL=$B
if [[ $(q 'select count(*) from "User" where official') != 0 ]]; then
	echo "SKIP  there is an official account here already"; exit 0
fi
trap 'q "delete from \"User\" where email in ('"'$E1','$E2'"')" >/dev/null; rm -rf "$D"' EXIT
post "$Bj" /register "name=Of B" "email=$E2" "password=password123" >/dev/null
UB=$(q "select id from \"User\" where email='$E2'")
run() { node scripts/official/run.mjs "$@" 2>&1; }
count() { q "select count(*) from \"PublishedRoad\" p join \"User\" u on u.id=p.\"userId\" where u.email='$E1' and p.listed and p.live is not null"; }

r=$(run); [[ $? != 0 && $r == *'Which email'* ]] && ok "asks for an address" || bad "no address" "$r"
r=$(run "$E2"); [[ $r == *'ordinary account'* && $(q "select official from \"User\" where id='$UB'") == f ]] && ok "never takes over somebody's account" || bad "TAKEOVER" "$r"
N=$(grep -c '^		title:' scripts/official/roads.ts)
r=$(run "$E1"); [[ $N -ge 8 && $(count) == "$N" ]] && ok "publishes all $N" || bad "publish" "$(count) of $N: $r"
LINK=$(echo "$r" | grep -o '/reset/[A-Za-z0-9_-]*')
SLUG=$(echo "$r" | sed -n 's#.*/r/##p' | tail -1)
r=$(run "$E1"); [[ $(count) == "$N" && $r != *published* && $r != */reset/* ]] && ok "again: nothing twice, no new link" || bad "twice" "$(count) $r"
r=$(run "of-other-$TS@example.com"); [[ $r == *'there already'* ]] && ok "one such account only" || bad "second" "$r"

get "$D/x" "/r/$SLUG" >/dev/null; shows 'A roadmap by Sketchroad' && shows 'from Sketchroad itself' && ok "marked on its page" || bad "mark" "$SLUG"
curl -s "$B/explore" > "$D/body"; shows 'from Sketchroad itself' && ok "and in Explore" || bad "explore" ""
r=$(act "$A" "$LINK" password=password123 confirm=password123); [[ $r == *redirect* && $(get "$A" /today) == 200* ]] && ok "its password is chosen over the link" || bad "link" "$r"
r=$(get "$A" /roadmap); [[ $r == 200* ]] && ok "its roads can be changed in the app" || bad "app" "$r"

post "$Bj" '/roadmap/new?/save' "data={\"title\":\"Of road\",\"description\":\"\",\"threadId\":\"\",\"version\":\"\",\"seen\":[],\"lines\":[{\"level\":0,\"title\":\"One\",\"note\":\"\"}]}" >/dev/null
P=$(q "select id from \"Thread\" where \"userId\"='$UB' and title='Of road'"); I=$(q "select id from \"Item\" where \"threadId\"='$P'")
as() { act "$Bj" "/roadmap/publish?/save&project=$P" "data={\"title\":\"Of road\",\"author\":\"$1\",\"intro\":\"\",\"dates\":false,\"stops\":[{\"id\":\"$I\",\"on\":true,\"steps\":true,\"note\":\"\"}],\"notes\":[],\"decisions\":[],\"official\":true}"; }
n=0; for a in Sketchroad ' sketchroad ' 'The Sketchroad Team' 'Sketch Road' 'Sketchroad Official' 'Ｓｋｅｔｃｈｒｏａｄ'; do [[ $(as "$a") == *'own'* ]] || { bad "NAME TAKEN" "$a"; n=1; }; done; [[ $n == 0 ]] && ok "nobody else publishes as Sketchroad"
r=$(as 'Sketchy Ann'); [[ $r == *redirect* ]] && ok "other names are fine" || bad "name" "$r"
[[ $(q "select official from \"User\" where id='$UB'") == f ]] && ok "nobody can give themselves the mark" || bad "SELF MARKED" ""
summary
