#!/usr/bin/env bash
# Settings → AI: keys stored encrypted, never shown, removable; AI endpoints need a key.
# Never calls a real provider (no "Check key" here).
. "$(dirname "$0")/lib.sh"

post "$A" /register "name=AI A" "email=ai-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=AI B" "email=ai-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='ai-$TS@example.com'")
FAKE="sk-ant-test-$TS-abcdWXYZ"

echo "== without a key"
r=$(get "$A" "/settings?section=ai"); [[ $r == 200* ]] && shows 'AI inside Sketchroad' && ok "settings page" || bad "settings" "$r"
r=$(curl -s -b "$A" -H "Origin: $B" -H 'content-type: application/json' -d '{"text":"buy milk"}' "$B/ai/capture")
[[ $r == *'Set up AI in Settings'* ]] && ok "AI endpoints say to set up a key" || bad "no key" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -H "Origin: $B" -H 'content-type: application/json' -d '{"text":"x"}' "$B/ai/capture")
[[ $r == 401 ]] && ok "logged out: 401" || bad "anon" "$r"
get "$A" /today >/dev/null
has '"aiEnabled":false' || has 'aiEnabled:false' && ok "AI off in page data" || bad "aiEnabled" ""

echo "== save"
r=$(act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-opus-5-5" "key=")
[[ $r == *'"status":400'* && $r == *'Paste an API key'* ]] && ok "first save needs a key" || bad "no key save" "$r"
r=$(act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-opus-5-5" "key=has spaces in it")
[[ $r == *'"status":400'* ]] && ok "malformed key refused" || bad "bad key" "$r"
r=$(act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=bad model!" "key=$FAKE")
[[ $r == *'"status":400'* ]] && ok "malformed model refused" || bad "bad model" "$r"
r=$(act "$A" '/settings?/saveAi' "provider=NOPE" "model=x" "key=$FAKE")
[[ $r == *'"status":400'* ]] && ok "unknown provider refused" || bad "bad provider" "$r"
r=$(act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-opus-5-5" "key=$FAKE")
[[ $r == *'"type":"success"'* ]] && ok "save" || bad "save" "$r"
row=$(q "select provider||'|'||model||'|'||\"keyLast4\"||'|'||\"keyCipher\" from \"AiSetting\" where \"userId\"='$UA'")
[[ $row == "ANTHROPIC|claude-opus-5-5|WXYZ|v1:"* ]] && ok "stored with last 4 and a v1 cipher" || bad "row" "$row"
[[ $row != *"$FAKE"* && $row != *"abcdWXYZ"* ]] && ok "the key is not stored in plain text" || bad "plaintext" ""

get "$A" "/settings?section=ai" >/dev/null
shows 'key ending WXYZ' && ok "shows only the last 4" || bad "last4" ""
! has "$FAKE" && ! has "test-$TS" && ok "the key never reaches the page" || bad "key leaked" ""
get "$A" /today >/dev/null
(has '"aiEnabled":true' || has 'aiEnabled:true') && ok "AI on in page data" || bad "aiEnabled on" ""

echo "== update, switch, remove"
act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-haiku-5-5" "key=" >/dev/null
r=$(q "select model||'|'||\"keyLast4\" from \"AiSetting\" where \"userId\"='$UA'")
[[ $r == "claude-haiku-5-5|WXYZ" ]] && ok "change model, keep key" || bad "keep key" "$r"
r=$(act "$A" '/settings?/saveAi' "provider=OPENAI" "model=gpt-x" "key=")
[[ $r == *'"status":400'* && $(q "select provider from \"AiSetting\" where \"userId\"='$UA'") == ANTHROPIC ]] \
  && ok "switching provider needs that provider's key" || bad "switch" "$r"
r=$(act "$Bj" '/settings?/removeAi' "confirm=1")
[[ $(q "select count(*) from \"AiSetting\" where \"userId\"='$UA'") == 1 ]] && ok "B can't remove A's key" || bad "B remove" "$r"
r=$(act "$A" '/settings?/removeAi' "confirm=0")
[[ $r == *'"status":400'* ]] && ok "remove needs confirming" || bad "unconfirmed" "$r"
act "$A" '/settings?/removeAi' "confirm=1" >/dev/null
[[ $(q "select count(*) from \"AiSetting\" where \"userId\"='$UA'") == 0 ]] && ok "remove deletes the key" || bad "remove" ""

echo "== bad requests to AI endpoints"
act "$A" '/settings?/saveAi' "provider=ANTHROPIC" "model=claude-opus-5-5" "key=$FAKE" >/dev/null
r=$(curl -s -b "$A" -H "Origin: $B" -H 'content-type: application/json' -d '{"id":"not-a-uuid"}' "$B/ai/steps")
[[ $r == *'Bad request'* ]] && ok "invalid body: 400" || bad "bad body" "$r"
PB=$(q "insert into \"Thread\" (id,\"userId\",title,slug,kind,\"updatedAt\") select gen_random_uuid(), id, 'B secret', 'b-secret', 'PROJECT', now() from \"User\" where email='ai-b-$TS@example.com' returning id" | head -1)
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$A" -H "Origin: $B" -H 'content-type: application/json' -d "{\"threadId\":\"$PB\"}" "$B/ai/summary")
[[ $r == 404 ]] && ok "can't summarise another user's project" || bad "cross-user summary" "$r"

summary
