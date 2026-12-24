#!/usr/bin/env bash
# A finished road as a picture to keep: only its owner's, only once it's finished.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Ks A" "email=ks-a-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Ks B" "email=ks-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='ks-a-$TS@example.com'")
PNG=iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==
F=$(q "insert into \"Attachment\" (id,\"userId\",name,mime,size,data) values (gen_random_uuid(),'$UA','p.png','image/png',70,decode('$PNG','base64')) returning id" | head -1)
post "$A" '/roadmap/new?/save' "data={\"title\":\"Kept road\",\"description\":\"\",\"threadId\":\"\",\"version\":\"\",\"seen\":[],\"lines\":[{\"level\":0,\"title\":\"One\",\"note\":\"![p](/files/$F)\"},{\"level\":1,\"title\":\"Part\",\"note\":\"\"},{\"level\":0,\"title\":\"Two\",\"note\":\"\"}]}" >/dev/null
R=$(q "select id from \"Roadmap\" where \"userId\"='$UA'")
tick() { act "$A" "/roadmap/$R?/tick" "node=$(q "select id from \"RoadNode\" where \"roadmapId\"='$R' and title='$1'")" "on=$2" >/dev/null; }
K="/roadmap/$R/keepsake"
pic() { curl -s -o "$D/pic" -w '%{http_code} %{content_type}' -b "$1" "$B$K/picture.png$2"; }

tick One 1
r=$(get "$A" "$K"); [[ $r == 303*"/roadmap/$R" ]] && ok "not before the end" || bad "early" "$r"
r=$(pic "$A"); [[ $r == 404* ]] && ok "nor its picture" || bad "early picture" "$r"
tick Two 1
get "$A" "/roadmap/$R" >/dev/null; shows 'Keep it as a picture' && ok "offered at the end" || bad "offer" ""
r=$(get "$A" "$K"); [[ $r == 200* ]] && shows 'You got there' && shows 'With your photos' && ok "its page" || bad "page" "$r"
r=$(pic "$A"); [[ $r == '200 image/png' && $(head -c 4 "$D/pic" | xxd -p) == 89504e47 ]] && ok "a picture" || bad "picture" "$r"
cp "$D/pic" "$D/full"; pic "$A" '?photos=0' >/dev/null; ! cmp -s "$D/pic" "$D/full" && ok "without the photos" || bad "photos off" ""
cp "$D/pic" "$D/full"; pic "$A" '?photos=0&days=0' >/dev/null; ! cmp -s "$D/pic" "$D/full" && ok "without the days" || bad "days off" ""
E=$(curl -s -D - -o /dev/null -b "$A" "$B$K/picture.png" | tr -d '\r' | sed -n 's/^etag: //Ip'); r=$(curl -s -o /dev/null -w '%{http_code}' -b "$A" -H "If-None-Match: $E" "$B$K/picture.png"); [[ $r == 304 ]] && ok "drawn once" || bad "etag" "$r"
H=$(curl -s -D - -o /dev/null -b "$A" "$B$K"); [[ $H == *[Xx]-[Ff]rame-[Oo]ptions:\ DENY* && $H == *nosniff* ]] && ok "can't be put inside another site" || bad "headers" "$H"
q "update \"Attachment\" set data='broken' where id='$F'" >/dev/null; r=$(pic "$A" '?x=1'); [[ $r == '200 image/png' ]] && ok "a broken photo doesn't break it" || bad "broken photo" "$r"
r=$(pic "$Bj"); [[ $r == 404* ]] && ok "nobody else's" || bad "KEEPSAKE LEAK" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B$K/picture.png"); [[ $r == 303 || $r == 401 ]] && ok "logged out" || bad "anon" "$r"
tick Two 0; r=$(pic "$A"); [[ $r == 404* ]] && ok "opened again: back to walking" || bad "reopened" "$r"
summary
