#!/usr/bin/env bash
# Projects without kinds, renaming and deleting, and Knowledge search across everything.
. "$(dirname "$0")/lib.sh"

echo "== setup"
post "$A" /register "name=Search A" "email=pr-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Search B" "email=pr-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='pr-$TS@example.com'")
UB=$(q "select id from \"User\" where email='pr-b-$TS@example.com'")
[[ -n $UA && -n $UB ]] && ok "two users" || bad "setup" ""

echo "== projects don't ask for a kind"
r=$(post "$A" '/projects?/create' "title=Garden shed")
[[ $r == "303 $B/projects/garden-shed" ]] && ok "create with just a name" || bad "create" "$r"
[[ $(q "select kind from \"Thread\" where \"userId\"='$UA' and slug='garden-shed'") == PROJECT ]] && ok "kind defaults to PROJECT" || bad "default kind" ""
post "$A" '/projects?/create' "title=Old style" "kind=LEARNING" >/dev/null
[[ $(q "select kind from \"Thread\" where \"userId\"='$UA' and slug='old-style'") == LEARNING ]] && ok "a given kind is still accepted" || bad "given kind" ""
get "$A" /projects >/dev/null
! has 'name="kind"' && ok "no kind picker on the form" || bad "kind picker" "shown"
PA=$(q "select id from \"Thread\" where \"userId\"='$UA' and slug='garden-shed'")

echo "== rename and delete"
r=$(post "$A" '/projects/garden-shed?/edit' "title=Garden shed build" "description=Timber from the yard")
[[ $r == "303 $B/projects/garden-shed-build" ]] && ok "rename moves the address" || bad "rename" "$r"
[[ $(q "select title||'|'||slug||'|'||description from \"Thread\" where id='$PA'") == "Garden shed build|garden-shed-build|Timber from the yard" ]] && ok "name, address, description saved" || bad "saved" ""
r=$(act "$A" '/projects/garden-shed-build?/edit' "title=Garden shed build" "description=")
[[ $r == *'"type":"success"'* && $(q "select coalesce(description,'NULL') from \"Thread\" where id='$PA'") == NULL ]] && ok "same name keeps the address; empty description clears it" || bad "clear desc" "$r"
r=$(act "$A" '/projects/garden-shed-build?/edit' "title=  ")
[[ $r == *'"status":400'* && $r == *'Title is required'* ]] && ok "name required" || bad "empty name" "$r"
r=$(post "$A" '/projects/old-style?/edit' "title=Garden shed build")
[[ $r == "303 $B/projects/garden-shed-build-2" ]] && ok "a taken address gets a number" || bad "slug clash" "$r"
r=$(post "$Bj" '/projects/garden-shed-build?/edit' "title=hacked")
[[ $r == 404* && $(q "select title from \"Thread\" where id='$PA'") == "Garden shed build" ]] && ok "B can't rename A's project" || bad "B rename" "$r"

act "$A" '/items?/capture' "text=[] Buy screws" "threadId=$PA" >/dev/null
act "$A" '/items?/decide' "decision=Use cedar" "reasoning=Lasts longer" "threadId=$PA" >/dev/null
post "$A" '/projects/garden-shed-build?/setNextStep' "nextStep=Measure the base" >/dev/null
echo "== copying it"
r=$(get "$A" '/projects/garden-shed-build/copy?as=md'); [[ $r == 200* ]] && has '# Garden shed build' && has '- [ ] Buy screws' && has '**Why:** Lasts longer' && has '**Next step:** Measure the base' && ok "as Markdown" || bad "copy md" "$r"
r=$(get "$A" '/projects/garden-shed-build/copy?as=json'); [[ $r == 200* && $(node -p "const p=JSON.parse(require('fs').readFileSync('$D/body','utf8')); p.title+'|'+p.todos[0].text+'|'+p.decisions[0].decision+'|'+('id' in p)") == 'Garden shed build|Buy screws|Use cedar|false' ]] && ok "as JSON, without ids" || bad "copy json" "$r"
r=$(get "$A" '/projects/garden-shed-build/copy?as=pdf'); [[ $r == 400* ]] && ok "nothing else" || bad "copy pdf" "$r"
r=$(get "$Bj" '/projects/garden-shed-build/copy?as=json'); [[ $r == 404* ]] && ! has 'Buy screws' && ok "B can't copy A's project" || bad "COPY LEAK" "$r"
r=$(act "$A" '/projects/garden-shed-build?/delete' "confirm=0")
[[ $r == *'"status":400'* && $(q "select count(*) from \"Thread\" where id='$PA'") == 1 ]] && ok "delete needs confirming" || bad "unconfirmed delete" "$r"
r=$(post "$Bj" '/projects/garden-shed-build?/delete' "confirm=1")
[[ $(q "select count(*) from \"Thread\" where id='$PA'") == 1 ]] && ok "B can't delete A's project" || bad "B delete" "$r"
r=$(post "$A" '/projects/garden-shed-build?/delete' "confirm=1")
[[ $r == "303 $B/projects" && $(q "select count(*) from \"Thread\" where id='$PA'") == 0 ]] && ok "delete goes back to Projects" || bad "delete" "$r"
r=$(q "select (select count(*) from \"Item\" where \"userId\"='$UA' and body='Buy screws' and \"threadId\" is null)||'|'||(select count(*) from \"Decision\" where \"userId\"='$UA' and decision='Use cedar' and \"threadId\" is null)||'|'||(select count(*) from \"ThreadEvent\" where \"threadId\"='$PA')")
[[ $r == "1|1|0" ]] && ok "its lines and decisions are kept, unfiled; history goes" || bad "kept on delete" "$r"

echo "== Knowledge searches everything"
post "$A" '/projects?/create' "title=Bike repair" "description=Fix the wobbly wheel" >/dev/null
PB=$(q "select id from \"Thread\" where \"userId\"='$UA' and slug='bike-repair'")
act "$A" '/items?/capture' "text=Spokes look bent" "threadId=$PB" >/dev/null
SP=$(q "select id from \"Item\" where \"userId\"='$UA' and body='Spokes look bent'")
act "$A" '/items?/reply' "parentId=$SP" "body=The shop says a new rim is cheaper" >/dev/null
act "$A" '/items?/capture' "text=[] Order parts
	inner tube for the rim" "threadId=$PB" >/dev/null
act "$A" '/items?/capture' "text=? Which tyre width" "threadId=$PB" >/dev/null
act "$A" '/items?/decide' "decision=Replace the whole wheel" "reasoning=The rim is cracked" "threadId=$PB" >/dev/null
q "insert into \"Item\" (id,\"userId\",type,body,day,\"updatedAt\") values (gen_random_uuid(),'$UB','NOTE','B rim secret','$TODAY',now())" >/dev/null

get "$A" '/knowledge?q=rim' >/dev/null
shows 'results for “rim”' && ok "search shows a result count" || bad "count" "$(text | grep -oE '[0-9]+ results? for' | head -1)"
shows 'Spokes look bent' && ok "a match in a reply finds its line" || bad "reply match" ""
shows 'Order parts' && ok "a match in a step finds its to-do" || bad "step match" ""
shows 'Replace the whole wheel' && ok "decisions are searched (reasoning too)" || bad "decision match" ""
! shows 'B rim secret' && ok "another user's lines never show" || bad "leak" "shown"
has '<mark' && ok "matches are highlighted" || bad "highlight" ""
get "$A" '/knowledge?q=wobbly' >/dev/null
shows 'Bike repair' && ok "projects are searched (description)" || bad "project match" ""
get "$A" '/knowledge?q=tyre%20width' >/dev/null
shows 'Which tyre width' && shows 'To-dos and questions' && ok "questions are searched" || bad "question match" ""
get "$A" "/knowledge?q=rim&project=$PB" >/dev/null
shows 'Spokes look bent' && ! shows 'Bike repair 1' && ok "project filter narrows the search" || bad "project filter" ""
get "$A" '/knowledge?q=zzzznothing' >/dev/null
shows 'Nothing found' && ok "no matches: says so" || bad "empty search" ""
get "$A" '/knowledge' >/dev/null
shows 'Spokes look bent' && ! shows 'Order parts' && ok "without a search it lists notes" || bad "browse" ""
r=$(get "$A" "/knowledge?q=$(printf 'x%.0s' $(seq 1 300))"); [[ $r == 200* ]] && ok "an overlong search doesn't error" || bad "long q" "$r"

echo "== addresses"
post "$A" '/projects?/create' "title=My flat $TS" "kind=PROJECT" >/dev/null
act "$A" "/projects/my-flat-$TS?/edit" "title=My FLAT, $TS" "description=" >/dev/null
r=$(q "select slug from \"Thread\" where title='My FLAT, $TS'"); [[ $r == "my-flat-$TS" ]] && ok "another way to write the name keeps the address" || bad "address" "$r"
for i in 1 2 3 4; do (post "$A" '/projects?/create' "title=Race $TS" "kind=PROJECT" >"$D/race$i") & done; wait
r=$(q "select count(distinct slug) from \"Thread\" where title='Race $TS'"); [[ $r == 4 ]] && ok "four at the same moment: four addresses" || bad "race" "$r"

summary
