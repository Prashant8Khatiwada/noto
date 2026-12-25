#!/usr/bin/env bash
# Sharing: read-only link (on/off, files, no emails), invites with roles,
# comments, leaving, and who can't do what.
. "$(dirname "$0")/lib.sh"
Cj="$D/c.jar"; EA="share-$TS@example.com"; EB="share-b-$TS@example.com"
post "$A" /register "name=Sharer Ann" "email=$EA" "password=password123" >/dev/null
post "$Bj" /register "name=Ben Viewer" "email=$EB" "password=password123" >/dev/null
post "$Cj" /register "name=Cat Outsider" "email=share-c-$TS@example.com" "password=password123" >/dev/null
post "$A" '/projects?/create' "title=Garden plan" >/dev/null
TID=$(q "select t.id from \"Thread\" t join \"User\" u on u.id=t.\"userId\" where u.email='$EA' and t.slug='garden-plan'")
printf '\x89PNG\r\n\x1a\n0000' > "$D/p.png"
F1=$(curl -s -b "$A" -H "Origin: $B" -F "file=@$D/p.png;type=image/png" "$B/files" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
F2=$(curl -s -b "$A" -H "Origin: $B" -F "file=@$D/p.png;type=image/png" "$B/files" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
act "$A" '/items?/capture' "text=Plant tomatoes in May ![bed](/files/$F1)" "threadId=$TID" >/dev/null
act "$A" '/items?/capture' "text=Private thought elsewhere ![x](/files/$F2)" >/dev/null

echo "== link"
r=$(act "$A" '/projects/garden-plan?/shareOn' "x=1"); [[ $r == *'"type":"success"'* ]] && ok "turn the link on" || bad "on" "$r"
TOK=$(q "select token from \"ShareLink\" where \"threadId\"='$TID' and \"revokedAt\" is null")
[[ ${#TOK} -ge 30 ]] && ok "long random token" || bad "token" "$TOK"
r=$(curl -s -o "$D/body" -w '%{http_code}|%header{x-robots-tag}|%header{referrer-policy}' "$B/s/$TOK")
[[ $r == '200|noindex, nofollow|same-origin' ]] && ok "anyone can read it, not indexed" || bad "public" "$r"
shows 'Plant tomatoes in May' && shows 'Shared by Sharer' && ok "shows the project" || bad "content" ""
! grep -q "$EA" "$D/body" && ok "owner's email not on the page" || bad "email leak" ""
! shows 'Private thought' && ok "only this project" || bad "leak other" ""
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/s/$TOK/files/$F1"); [[ $r == 200 ]] && ok "its images load" || bad "file" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/s/$TOK/files/$F2"); [[ $r == 404 ]] && ok "other files don't" || bad "other file" "$r"
r=$(act "$A" '/projects/garden-plan?/shareOn' "x=1"); [[ $(q "select count(*) from \"ShareLink\" where \"threadId\"='$TID'") == 1 ]] && ok "same link when on again" || bad "dupe" ""
r=$(act "$Bj" '/projects/garden-plan?/shareOn' "x=1"); [[ $r == *'"status":404'* ]] && ok "others can't share it" || bad "b share" "$r"
act "$A" '/projects/garden-plan?/shareOff' "x=1" >/dev/null
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/s/$TOK"); [[ $r == 404 ]] && ok "off: link stops" || bad "off" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/s/$TOK/files/$F1"); [[ $r == 404 ]] && ok "off: files stop" || bad "off file" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/s/not-a-real-token-at-all-xyz"); [[ $r == 404 ]] && ok "unknown link: 404" || bad "bad token" "$r"

echo "== invite"
r=$(act "$A" '/projects/garden-plan?/invite' "email=nobody-$TS@example.com" "role=VIEWER"); [[ $r == *'No Sketchroad account'* ]] && ok "unknown email" || bad "unknown" "$r"
r=$(act "$A" '/projects/garden-plan?/invite' "email=$EA" "role=VIEWER"); [[ $r == *"That's you"* || $r == *'That\u0027s you'* || $r == *'you own'* ]] && ok "not yourself" || bad "self" "$r"
r=$(act "$A" '/projects/garden-plan?/invite' "email=$EB" "role=OWNER"); [[ $r == *'"status":400'* ]] && ok "bad role refused" || bad "role" "$r"
r=$(act "$A" '/projects/garden-plan?/invite' "email=$EB" "role=VIEWER"); [[ $r == *'"type":"success"'* && $r == *'Ben Viewer'* ]] && ok "invite as viewer" || bad "invite" "$r"
get "$Bj" /today >/dev/null; shows 'Shared with me' && ok "B gets Shared with me" || bad "nav" ""
get "$Cj" /today >/dev/null; ! shows 'Shared with me' && ok "not for others" || bad "c nav" ""
r=$(get "$Bj" /shared); shows 'Garden plan' && shows 'can view' && ok "listed" || bad "list" "$r"
r=$(get "$Bj" "/shared/$TID"); [[ $r == 200* ]] && shows 'Plant tomatoes in May' && ok "B reads it" || bad "b read" "$r"
! shows 'Add a comment' && ok "viewer has no comment box" || bad "box" ""
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$Bj" "$B/files/$F1"); [[ $r == 200 ]] && ok "member sees its images" || bad "member file" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$Bj" "$B/files/$F2"); [[ $r == 404 ]] && ok "but not other files" || bad "member other" "$r"
r=$(get "$Cj" "/shared/$TID"); [[ $r == 404* ]] && ok "outsider: 404" || bad "c read" "$r"
r=$(get "$Bj" /projects/garden-plan); [[ $r == 404* ]] && ok "B can't open the owner's page" || bad "b owner page" "$r"

echo "== comments"
r=$(act "$Bj" "/shared/$TID?/comment" "body=Nice plan"); [[ $r == *'"status":403'* ]] && ok "viewer can't comment" || bad "viewer comment" "$r"
MID=$(q "select id from \"ProjectMember\" where \"threadId\"='$TID'")
act "$A" '/projects/garden-plan?/setRole' "memberId=$MID" "role=COMMENTER" >/dev/null
[[ $(q "select role from \"ProjectMember\" where id='$MID'") == COMMENTER ]] && ok "change role" || bad "set role" ""
r=$(act "$Bj" "/shared/$TID?/comment" "body=Water them **daily**"); [[ $r == *'"type":"success"'* ]] && ok "commenter comments" || bad "comment" "$r"
r=$(act "$Cj" "/shared/$TID?/comment" "body=spam"); [[ $r == *'"status":404'* ]] && ok "outsider can't" || bad "c comment" "$r"
get "$A" /projects/garden-plan >/dev/null; shows 'Water them' && ok "owner sees it" || bad "owner sees" ""
act "$A" '/projects/garden-plan?/comment' "body=Will do" >/dev/null
CA=$(q "select c.id from \"Comment\" c join \"User\" u on u.id=c.\"userId\" where u.email='$EA'")
CB=$(q "select c.id from \"Comment\" c join \"User\" u on u.id=c.\"userId\" where u.email='$EB'")
r=$(act "$Bj" "/shared/$TID?/deleteComment" "id=$CA"); [[ $r == *'"status":404'* ]] && ok "B can't delete A's comment" || bad "b del a" "$r"
r=$(act "$A" '/projects/garden-plan?/deleteComment' "id=$CB"); [[ $(q "select count(*) from \"Comment\" where id='$CB'") == 0 ]] && ok "owner removes any comment" || bad "a del b" "$r"

echo "== leave and remove"
r=$(post "$Bj" "/shared/$TID?/leave" "x=1"); [[ $r == 303*/shared ]] && [[ $(q "select count(*) from \"ProjectMember\" where \"threadId\"='$TID'") == 0 ]] && ok "B leaves" || bad "leave" "$r"
r=$(get "$Bj" "/shared/$TID"); [[ $r == 404* ]] && ok "then can't read it" || bad "after leave" "$r"
act "$A" '/projects/garden-plan?/invite' "email=$EB" "role=VIEWER" >/dev/null
MID=$(q "select id from \"ProjectMember\" where \"threadId\"='$TID'")
r=$(act "$Cj" '/projects/garden-plan?/removeMember' "memberId=$MID"); [[ $(q "select count(*) from \"ProjectMember\" where id='$MID'") == 1 ]] && ok "others can't remove members" || bad "c remove" "$r"
act "$A" '/projects/garden-plan?/removeMember' "memberId=$MID" >/dev/null
[[ $(q "select count(*) from \"ProjectMember\" where id='$MID'") == 0 ]] && ok "owner removes" || bad "remove" ""

echo "== a stranger's file"
post "$Bj" '/projects?/create' "title=Trap $TS" "kind=PROJECT" >/dev/null; TRAP=$(q "select id from \"Thread\" where slug='trap-$TS'")
act "$Bj" '/items?/capture' "text=look /files/$F2" "threadId=$TRAP" >/dev/null
act "$Bj" "/projects/trap-$TS?/shareOn" x=1 >/dev/null; TT=$(q "select token from \"ShareLink\" where \"threadId\"='$TRAP'")
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/s/$TT/files/$F2"); [[ -n $TT && $r == 404 ]] && ok "linking to it in a project of one's own doesn't open it" || bad "stolen file" "$r"

summary
