#!/usr/bin/env bash
# Ask: a chat with your own AI, over your own notes. The app has to run with the
# stand-in from fake-ai.mjs (see there); without FAKE_AI only the edges are tested.
#   FAKE_AI=http://localhost:5198 bash tests/smoke/ask.sh
source "$(dirname "$0")/lib.sh"

post "$A" /register "name=Ann" "email=ask-a-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Bo" "email=ask-b-$TS@example.com" "password=password123" >/dev/null
KEYS="sk-ant-test-$TS-abcdWXYZ"
ask() { curl -s -b "$1" -H "Origin: $B" -H 'content-type: application/json' -d "$2" "$B/ai/chat"; }

r=$(get "$A" /knowledge/ask); [[ $r == 200* ]] && shows 'Connect your AI first' && ok "without a key it says so" || bad "no key" "$r"
r=$(ask "$A" '{"text":"hi","notes":true}'); [[ $r == *'Set up AI in Settings first'* ]] && ok "no key, no answer" || bad "no key" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -H "Origin: $B" -H 'content-type: application/json' -d '{"text":"hi","notes":true}' "$B/ai/chat")
[[ $r == 401 ]] && ok "logged out" || bad "logged out" "$r"

save_key() { act "$1" '/settings?/saveAi' "provider=$2" "model=$3" "key=$KEYS" >/dev/null; }
save_key "$A" ANTHROPIC claude-opus-5-6; save_key "$Bj" ANTHROPIC claude-opus-5-6
r=$(ask "$A" '{"text":"","notes":true}'); [[ $r == *'Bad request'* ]] && ok "an empty question is refused" || bad "empty" "$r"
r=$(ask "$A" '{"text":"hi","notes":true,"id":"6f2f0e0e-0000-4000-8000-000000000000"}'); [[ $r == *'gone'* ]] && ok "an unknown chat" || bad "unknown" "$r"
[[ -z ${FAKE_AI:-} ]] && { echo "SKIP  answers: FAKE_AI is not set"; summary; exit; }

post "$A" '/projects?/create' "title=Flat hunt" "kind=PROJECT" >/dev/null
act "$A" '/items?/capture' "text=The deposit for the river flat is two months #flat-hunt" >/dev/null
act "$A" '/items?/capture' "text=Buy oat milk" >/dev/null
act "$Bj" '/items?/capture' "text=The deposit secret of Bo" >/dev/null

r=$(ask "$A" '{"text":"What is the deposit?","notes":true}')
C=$(sed -n 's/.*"t":"start","id":"\([^"]*\)".*/\1/p' <<<"$r")
[[ $(grep -c '"t":"text"' <<<"$r") -ge 5 ]] && ok "the answer comes in pieces" || bad "pieces" "$r"
[[ $r == *'"text":"The deposit is **two months** [1]. Not this.'* ]] && ok "marks become numbers, made-up ones go" || bad "marks" "$r"
[[ $r == *'"kind":"note","title":"The deposit for the river flat'* ]] && ok "it says which note" || bad "source" "$r"
sent=$(curl -s "$FAKE_AI/last")
[[ $sent == *'river flat'*'What is the deposit?'* ]] && ok "the fitting note goes along" || bad "sent" "$sent"
[[ $sent != *'secret of Bo'* ]] && ok "nobody else's notes do" || bad "LEAK" "$sent"
[[ $sent == *'"fallbacks":"default"'* && $sent == *'"stream":true'* ]] && ok "the request is as documented" || bad "request" "$sent"

ask "$A" "{\"id\":\"$C\",\"text\":\"And why?\",\"notes\":false}" >/dev/null; sent=$(curl -s "$FAKE_AI/last")
[[ $sent == *'What is the deposit?'*'And why?'* ]] && ok "the chat so far goes along" || bad "history" "$sent"
[[ $sent != *'oat milk'* && $sent != *'<data>'* ]] && ok "with notes off, no notes go" || bad "notes off" "$sent"
[[ $(q "select jsonb_array_length(messages) from \"Chat\" where id='$C'") == 4 ]] && ok "both answers are kept" || bad "kept" ""
get "$A" "/knowledge/ask?c=$C" >/dev/null; shows 'From your notes' && shows 'And why?' && ok "the chat can be opened again" || bad "reopen" ""

r=$(ask "$A" '{"text":"badkey","notes":false}'); [[ $r == *'rejected this API key'* && $r != *'"done"'* ]] && ok "a bad key is explained" || bad "bad key" "$r"
r=$(ask "$A" '{"text":"refuse","notes":false}'); [[ $r == *'declined to answer'* ]] && ok "so is a refusal" || bad "refusal" "$r"
r=$(ask "$A" '{"text":"cutoff","notes":false}'); [[ $r == *'"partial":true'*'cut off'* ]] && ok "a cut-off answer is kept and marked" || bad "cut off" "$r"
curl -s -m 1.5 -b "$A" -H "Origin: $B" -H 'content-type: application/json' -d '{"text":"slow please","notes":false}' "$B/ai/chat" >/dev/null; sleep 1
r=$(q "select messages->1->>'partial', messages->1->>'text' like 'word0 word1%', messages->1->>'text' like '%word199%' from \"Chat\" c join \"User\" u on u.id=c.\"userId\" where title='slow please' and email='ask-a-$TS@example.com'")
[[ $r == 'true|t|f' ]] && ok "stopped half way: what was said is kept" || bad "stopped" "$r"

r=$(ask "$Bj" "{\"id\":\"$C\",\"text\":\"x\",\"notes\":false}"); [[ $r == *'gone'* ]] && ok "another person can't add to it" || bad "OWNERSHIP" "$r"
get "$Bj" "/knowledge/ask?c=$C" >/dev/null; has 'And why?' && bad "OWNERSHIP read" "" || ok "or read it"
act "$Bj" '/knowledge/ask?/delete' "id=$C" >/dev/null; [[ $(q "select count(*) from \"Chat\" where id='$C'") == 1 ]] && ok "or delete it" || bad "OWNERSHIP delete" ""
act "$A" '/knowledge/ask?/delete' "id=$C" >/dev/null; [[ $(q "select count(*) from \"Chat\" where id='$C'") == 0 ]] && ok "its owner can" || bad "delete" ""

save_key "$A" OPENAI gpt-x; r=$(ask "$A" '{"text":"What is the deposit?","notes":true}')
[[ $r == *'**two months** [1]'* && $(curl -s "$FAKE_AI/last") == *'/chat/completions'* ]] && ok "OpenAI" || bad "OpenAI" "$r"
save_key "$A" GEMINI gemini-x; r=$(ask "$A" '{"text":"What is the deposit?","notes":true}')
[[ $r == *'**two months** [1]'* && $(curl -s "$FAKE_AI/last") == *'streamGenerateContent'* ]] && ok "Gemini" || bad "Gemini" "$r"
summary
