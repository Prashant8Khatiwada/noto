#!/usr/bin/env bash
# Your data: export (JSON and Markdown, no secrets), import, and files (types, size, owner only).
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=Data A" "email=data-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Data B" "email=data-b-$TS@example.com" "password=password123" >/dev/null
act "$A" '/items?/capture' "text=[] Pack boxes @tomorrow
# Moving plan
- van on Friday" >/dev/null
act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-opus-5-5" "key=sk-ant-secret-$TS-WXYZ" >/dev/null

# multipart form post as use:enhance does
mpost() { local j=$1 p=$2; shift 2; local a=(); for kv in "$@"; do a+=(-F "$kv"); done
  curl -s -b "$j" -c "$j" -H "Origin: $B" -H "x-sveltekit-action: true" -H "Accept: application/json" "${a[@]}" "$B$p"; }

echo "== export"
r=$(get "$A" '/settings/export?format=json'); [[ $r == 200* ]] && ok "json export" || bad "json" "$r"
grep -q '"format": "sketchroad-export-1"' "$D/body" && grep -q 'Pack boxes' "$D/body" && grep -q '# Moving plan' "$D/body" \
  && ok "json has the lines" || bad "json content" "$(head -c 200 "$D/body")"
! grep -qiE 'passwordHash|keyCipher|secret-|sessions' "$D/body" && ok "json has no password, key or sessions" || bad "secrets" ""
r=$(curl -s -o /dev/null -w '%{content_type}|%header{content-disposition}' -b "$A" "$B/settings/export?format=md")
[[ $r == text/markdown*attachment* ]] && ok "markdown is a download" || bad "md headers" "$r"
get "$A" '/settings/export?format=md' >/dev/null
grep -q '^# Sketchroad export' "$D/body" && grep -q -- '- \[ \] Pack boxes' "$D/body" && ok "markdown reads well" || bad "md" "$(head -5 "$D/body")"
r=$(get "$A" '/settings/export?format=xml'); [[ $r == 400* ]] && ok "unknown format: 400" || bad "xml" "$r"
r=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$B/settings/export"); [[ $r == 303*login* ]] && ok "logged out: to login" || bad "anon export" "$r"

echo "== import"
printf '# Recipe\nFlour, eggs, milk\n' > "$D/recipe.md"
printf 'Plain note\n[] Call landlord\n? Deposit back' > "$D/lines.txt"
printf '<script>x</script>' > "$D/page.html"
r=$(mpost "$A" '/settings?/importNotes' "files=@$D/recipe.md" "mode=notes" "threadId=")
[[ $r == *'"type":"success"'* && $r == *'imported'* ]] && ok "import a file as a note" || bad "import note" "$r"
[[ $(q "select count(*) from \"Item\" i join \"User\" u on u.id=i.\"userId\" where u.email='data-$TS@example.com' and i.body like '# Recipe%Flour%'") == 1 ]] \
  && ok "the note keeps its text" || bad "note body" ""
r=$(mpost "$A" '/settings?/importNotes' "files=@$D/lines.txt" "mode=lines")
[[ $r == *'"type":"success"'* ]] && [[ $(q "select string_agg(type::text, ',' order by type) from \"Item\" i join \"User\" u on u.id=i.\"userId\" where u.email='data-$TS@example.com' and i.body in ('Plain note','Call landlord','Deposit back')") == 'NOTE,TODO,LOOP' ]] \
  && ok "import line by line" || bad "import lines" "$r"
r=$(mpost "$A" '/settings?/importNotes' "files=@$D/page.html")
[[ $r == *'"status":400'* && $r == *"isn't a .md or .txt"* ]] && ok "other file types refused" || bad "html import" "$r"
r=$(mpost "$A" '/settings?/importNotes' "mode=notes")
[[ $r == *'"status":400'* ]] && ok "no files: 400" || bad "empty import" "$r"

echo "== files"
printf '\x89PNG\r\n\x1a\n0000' > "$D/pic.png"
printf '<svg onload="alert(1)"/>' > "$D/x.svg"
r=$(curl -s -b "$A" -H "Origin: $B" -F "file=@$D/pic.png;type=image/png" "$B/files")
ID=$(echo "$r" | sed -n 's/.*"id":"\([^"]*\)".*/\1/p')
[[ -n $ID && $r == *"\"url\":\"/files/$ID\""* ]] && ok "upload an image" || bad "upload" "$r"
r=$(curl -s -o /dev/null -w '%{http_code} %{content_type} %header{x-content-type-options}' -b "$A" "$B/files/$ID")
[[ $r == "200 image/png nosniff" ]] && ok "owner can open it" || bad "owner get" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$Bj" "$B/files/$ID"); [[ $r == 404 ]] && ok "someone else: 404" || bad "other user" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/files/$ID"); [[ $r == 303 ]] && ok "logged out: redirect" || bad "anon file" "$r"
r=$(curl -s -b "$A" -H "Origin: $B" -F "file=@$D/x.svg;type=image/svg+xml" "$B/files")
[[ $r == *'Only images'* ]] && ok "SVG refused" || bad "svg" "$r"
head -c 5100000 /dev/zero > "$D/big.png"
r=$(curl -s -b "$A" -H "Origin: $B" -F "file=@$D/big.png;type=image/png" "$B/files")
[[ $r == *'up to 5 MB'* ]] && ok "over 5 MB refused" || bad "big" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$A" "$B/files/not-a-uuid"); [[ $r == 404 ]] && ok "bad id: 404" || bad "bad id" "$r"

echo "== importing files that aren't right"
up() { curl -s -b "$A" -H "Origin: $B" -H 'x-sveltekit-action: true' -H 'accept: application/json' "$@" "$B/settings?/importNotes"; }
printf 'only once %s' "$TS" >"$D/1.txt"; printf 'see ticket #42' >"$D/2.txt"
r=$(up -F "files=@$D/1.txt" -F "files=@$D/2.txt" -F mode=lines)
[[ $r == *'Nothing was imported'* && $(q "select count(*) from \"Item\" where body='only once $TS'") == 0 ]] && ok "one bad file: none of them" || bad "half import" "$r"
printf 'From Notepad %s' "$TS" | iconv -t UTF-16 >"$D/n.txt"; r=$(up -F "files=@$D/n.txt" -F mode=lines)
[[ $(q "select count(*) from \"Item\" where body='From Notepad $TS'") == 1 ]] && ok "UTF-16 is read" || bad "utf-16" "$r"
printf '\1\0\2\0' >"$D/b.txt"; r=$(up -F "files=@$D/b.txt" -F mode=notes); [[ $r == *'text file Sketchroad can read'* ]] && ok "something else is refused" || bad "binary" "$r"

summary
