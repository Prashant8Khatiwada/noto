#!/usr/bin/env bash
# Reference notes: made and changed from a form, listed on their project by tag.
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Ref A" "email=ref-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Ref B" "email=ref-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='ref-$TS@example.com'")
UB=$(q "select id from \"User\" where email='ref-b-$TS@example.com'")
post "$A" '/projects?/create' "title=AI Lab" >/dev/null
P=$(q "select id from \"Thread\" where \"userId\"='$UA'")
note() { q "select body||'|'||array_to_string(tags,',')||'|'||coalesce(day::text,'none') from \"Item\" where id='$1'"; }

act "$A" '/items?/saveNote' "id=" "threadId=$P" "title=Courses" "tags=Resources, +ai" "text=- one" >/dev/null
N=$(q "select id from \"Item\" where \"userId\"='$UA'")
[[ $(note "$N") == $'# Courses +resources +ai\n- one|resources,ai|none' ]] && ok "new note: title, tags, text, off the day page" || bad "new" "$(note "$N")"
get "$A" /projects/ai-lab >/dev/null; shows 'Reference 1' && ok "listed on the project" || bad "listed" ""
act "$A" '/items?/saveNote' "id=$N" "threadId=" "title=Books" "tags=reading" "text=- two" >/dev/null
[[ $(note "$N") == $'# Books +reading\n- two|reading|none' && $(q "select \"threadId\" from \"Item\" where id='$N'") == "$P" ]] && ok "editing changes text and tags, keeps the project" || bad "edit" "$(note "$N")"

echo "== refused"
r=$(act "$A" '/items?/saveNote' "id=" "threadId=$P" "title=" "tags=x" "text="); [[ $r == *'Write something first'* ]] && ok "empty note" || bad "empty" "$r"
r=$(act "$A" '/items?/saveNote' "id=" "threadId=$P" "title=T" "tags=2027" "text="); [[ $r == *'Tags start with a letter'* ]] && ok "bad tag" || bad "tag" "$r"
r=$(act "$Bj" '/items?/saveNote' "id=$N" "threadId=" "title=hacked" "tags=" "text="); [[ $r == *'Note not found'* && $(note "$N") == '# Books'* ]] && ok "another user's note" || bad "cross edit" "$r"
r=$(act "$Bj" '/items?/saveNote' "id=" "threadId=$P" "title=hacked" "tags=" "text="); [[ $r == *'Project not found'* && $(q "select count(*) from \"Item\" where \"userId\"='$UB'") == 0 ]] && ok "another user's project" || bad "cross project" "$r"
act "$A" '/items?/capture' "text=[] a task" >/dev/null; T=$(q "select id from \"Item\" where \"userId\"='$UA' and type='TODO'")
r=$(act "$A" '/items?/saveNote' "id=$T" "threadId=" "title=x" "tags=" "text="); [[ $r == *'Note not found'* ]] && ok "only notes" || bad "todo edit" "$r"

echo "== sticky notes and quick search"
r=$(act "$A" '/items?/sticky' "id=" $'text=Bank:\n[] call about the zebra card' "color=blue")
K=$(q "select id from \"Item\" where \"userId\"='$UA' and color is not null")
[[ $(q "select count(*)||'|'||max(color)||'|'||max(type::text) from \"Item\" where \"userId\"='$UA' and body like 'Bank:%'") == '1|blue|NOTE' ]] && ok "several lines stay one note, with its colour" || bad "sticky" "$r"
act "$A" '/items?/sticky' "id=$K" "text=Zebra card done" "color=green" >/dev/null
[[ $(q "select body||'|'||color from \"Item\" where id='$K'") == 'Zebra card done|green' ]] && ok "text and colour change" || bad "sticky edit" ""
r=$(act "$A" '/items?/sticky' "id=$K" "text=x" "color=url(evil)"); [[ $r == *'"status":400'* ]] && ok "unknown colour refused" || bad "colour" "$r"
r=$(act "$Bj" '/items?/sticky' "id=$K" "text=hacked" "color=pink"); [[ $r == *'Note not found'* && $(q "select body||color from \"Item\" where id='$K'") == 'Zebra card donegreen' ]] && ok "another user's sticky note" || bad "cross sticky" "$r"
get "$A" '/search?q=zebra' >/dev/null; has "$K" && ok "search finds it" || bad "search" "$(cat "$D/body")"
get "$Bj" '/search?q=zebra' >/dev/null; [[ $(cat "$D/body") == '{"hits":[]}' ]] && ok "others don't" || bad "search leak" "$(cat "$D/body")"
r=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$B/search?q=zebra"); [[ $r == 303*login* ]] && ok "search: logged out" || bad "anon search" "$r"

echo "== what's on the roadmap"
X="{\"title\":\"Road\",\"description\":\"\",\"threadId\":\"$P\",\"version\":\"\",\"seen\":[],\"lines\":[{\"level\":0,\"title\":\"Basics\",\"label\":\"Month 1\",\"note\":\"See [the talk](https://talk.example/1)\"},{\"level\":1,\"title\":\"Official docs\",\"note\":\"\",\"url\":\"https://docs.example/a\"}]}"
act "$A" '/roadmap/edit?/save' "data=$X" >/dev/null; S=$(q "select slug from \"Thread\" where id='$P'"); R=$(q "select id from \"Roadmap\" where \"threadId\"='$P'"); n=$(q "select count(*) from \"Item\" where \"threadId\"='$P' and type='NOTE'")
get "$A" "/projects/$S?view=reference" >/dev/null; shows 'On the roadmap' && shows 'Month 1: Basics 2' && shows 'the talk' && shows 'docs.example' && shows 'Books' && ! shows 'Its page on' && ok "its links are in Reference, beside the notes" || bad "road" "$(text | grep -o 'On the roadmap.*' | head -c 300)"
[[ $(q "select count(*) from \"Item\" where \"threadId\"='$P' and type='NOTE'") == "$n" ]] && ok "shown, not copied" || bad "copied" ""
q "update \"RoadNode\" set url='https://new.example/b' where \"roadmapId\"='$R' and url<>''" >/dev/null; get "$A" "/projects/$S?view=reference" >/dev/null; shows 'new.example' && ! shows 'docs.example' && ok "a change on the road is there at once" || bad "sync" ""

summary
