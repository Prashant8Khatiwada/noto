#!/usr/bin/env bash
# Organise: templates, pin, archive, +tags and saved searches.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Org A" "email=org-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Org B" "email=org-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='org-$TS@example.com'")

echo "== templates"
r=$(post "$A" '/projects?/create' "title=New flat" "template=move")
[[ $r == 303*/projects/new-flat ]] && ok "create from a template" || bad "create" "$r"
TID=$(q "select id from \"Thread\" where \"userId\"='$UA' and slug='new-flat'")
[[ $(q "select \"nextStep\" from \"Thread\" where id='$TID'") == 'List what matters most in the new place' ]] && ok "template sets the next step" || bad "next step" ""
n=$(q "select count(*) from \"Item\" where \"threadId\"='$TID' and \"parentId\" is null")
[[ $n == 6 ]] && ok "template adds its lines" || bad "lines" "$n"
[[ $(q "select count(*) from \"Item\" where \"threadId\"='$TID' and day is not null") == 0 ]] && ok "template lines are undated" || bad "dated" ""
[[ $(q "select count(*) from \"Item\" where \"threadId\"='$TID' and \"parentId\" is not null") == 2 ]] && ok "checklist steps too" || bad "steps" ""
r=$(post "$A" '/projects?/create' "title=Blank one" "template=")
[[ $r == 303*/projects/blank-one ]] && [[ $(q "select count(*) from \"Item\" i join \"Thread\" t on t.id=i.\"threadId\" where t.slug='blank-one' and t.\"userId\"='$UA'") == 0 ]] && ok "blank project is empty" || bad "blank" "$r"

echo "== pin"
r=$(act "$A" '/projects/new-flat?/pin' "pinned=1"); [[ $r == *'"type":"success"'* ]] && ok "pin" || bad "pin" "$r"
[[ $(q "select pinned from \"Thread\" where id='$TID'") == t ]] && ok "saved as pinned" || bad "pinned" ""
get "$A" /today >/dev/null; shows 'Pinned' && shows 'New flat' && ok "pinned in the sidebar" || bad "sidebar" ""
get "$A" /projects >/dev/null
[[ $(pos 'New flat') -lt $(pos 'Blank one') ]] && ok "pinned first in the list" || bad "order" ""
r=$(act "$Bj" '/projects/new-flat?/pin' "pinned=1"); [[ $r == *'"status":404'* ]] && ok "someone else can't pin it" || bad "other pin" "$r"
act "$A" '/projects/new-flat?/pin' "pinned=" >/dev/null
[[ $(q "select pinned from \"Thread\" where id='$TID'") == f ]] && ok "unpin" || bad "unpin" ""

echo "== archive"
act "$A" '/projects/new-flat?/pin' "pinned=1" >/dev/null
r=$(act "$A" '/projects/new-flat?/archive' "archived=1"); [[ $r == *'"type":"success"'* ]] && ok "archive" || bad "archive" "$r"
[[ $(q "select status||','||pinned::text from \"Thread\" where id='$TID'") == 'ARCHIVED,false' ]] && ok "archived and unpinned" || bad "state" ""
get "$A" /projects >/dev/null; ! shows 'New flat' && has 'archivedCount:1' && ok "gone from the list, counted" || bad "list" ""
get "$A" '/projects?archived=1' >/dev/null; shows 'New flat' && ok "in the archived list" || bad "archived list" ""
get "$A" /projects/new-flat >/dev/null; shows 'This project is archived' && ok "page still opens, says archived" || bad "page" ""
[[ $(q "select count(*) from \"Item\" where \"threadId\"='$TID'") == 8 ]] && ok "nothing deleted" || bad "kept" ""
act "$A" '/projects/new-flat?/archive' "archived=" >/dev/null
[[ $(q "select status from \"Thread\" where id='$TID'") == ACTIVE ]] && ok "restore" || bad "restore" ""

echo "== tags"
act "$A" '/items?/capture' "text=[] Pay rent +Money +home
Lunch with Sam +social
C++ notes +1" >/dev/null
[[ $(q "select array_to_string(tags, ',') from \"Item\" where \"userId\"='$UA' and body like 'Pay rent%'") == 'money,home' ]] && ok "tags saved" || bad "tags" ""
[[ $(q "select cardinality(tags) from \"Item\" where \"userId\"='$UA' and body like 'C++%'") == 0 ]] && ok "C++ and +1 aren't tags" || bad "false tags" ""
get "$A" '/knowledge?tag=money' >/dev/null
shows 'Pay rent' && ! shows 'Lunch with Sam' && ok "filter by tag (to-dos too)" || bad "tag filter" ""
shows '+money' && shows '+social' && ok "tag list" || bad "tag list" ""
r=$(get "$A" '/knowledge?tag=../x'); [[ $r == 200* ]] && shows 'Lunch with Sam' && ok "bad tag ignored (shows all notes)" || bad "bad tag" "$r"
get "$Bj" '/knowledge?tag=money' >/dev/null; ! shows 'Pay rent' && ok "others don't see your tags" || bad "leak" ""

echo "== saved searches"
r=$(act "$A" '/knowledge?/saveSearch' "name=Money" "query=tag=money"); [[ $r == *'"type":"success"'* ]] && ok "save a search" || bad "save" "$r"
get "$A" /knowledge >/dev/null; has 'tag=money' && shows 'Money' && ok "listed on Knowledge" || bad "listed" ""
r=$(act "$A" '/knowledge?/saveSearch' "name=Bad" "query=redirect=https://evil.example"); [[ $r == *'"status":400'* ]] && ok "only Knowledge filters" || bad "bad query" "$r"
r=$(act "$A" '/knowledge?/saveSearch' "name=" "query=q=x"); [[ $r == *'"status":400'* ]] && ok "needs a name" || bad "no name" "$r"
SID=$(q "select id from \"SavedSearch\" where \"userId\"='$UA'")
r=$(act "$Bj" '/knowledge?/deleteSearch' "id=$SID"); [[ $r == *'"status":404'* ]] && ok "someone else can't delete it" || bad "other delete" "$r"
act "$A" '/knowledge?/deleteSearch' "id=$SID" >/dev/null
[[ $(q "select count(*) from \"SavedSearch\" where \"userId\"='$UA'") == 0 ]] && ok "delete" || bad "delete" ""

summary
