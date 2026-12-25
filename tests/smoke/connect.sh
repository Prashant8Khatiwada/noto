#!/usr/bin/env bash
# ChatGPT and Claude: signing in (OAuth with PKCE), what the tools save and read, and
# everything that must not work.
. "$(dirname "$0")/lib.sh"
M="connect-$TS@example.com"; O="connect-other-$TS@example.com"
post "$A" /register "name=Maya" "email=$M" "password=password123" >/dev/null
post "$Bj" /register "name=Omar" "email=$O" "password=password123" >/dev/null
me=$(q "select id from \"User\" where email='$M'"); other=$(q "select id from \"User\" where email='$O'")

j() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let v;try{v=JSON.parse(s)}catch{return console.log("not json: "+s.slice(0,80))};for(const k of process.argv[1].split("."))v=v?.[k];console.log(typeof v==="object"?JSON.stringify(v):String(v))})' "$1"; }
is() { [[ $2 == "$3" ]] && ok "$1" || bad "$1" "$2"; }
like() { [[ $2 == *"$3"* ]] && ok "$1" || bad "$1" "$2"; }
code() { curl -s -o "$D/body" -D "$D/head" -w '%{http_code}' "$@"; }
form() { local p=$1; shift; local a=(); for kv in "$@"; do a+=(--data-urlencode "$kv"); done; curl -s "${a[@]}" "$B$p"; }

# ---- finding the way
r=$(code -X POST -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"initialize"}' "$B/mcp")
is "not connected: 401" "$r" 401
like "it says where to sign in" "$(grep -i www-authenticate "$D/head")" "resource_metadata=\"$B/.well-known/oauth-protected-resource/mcp\""
is "the login cookie is worth nothing here" "$(code -b "$A" -X POST -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"ping"}' "$B/mcp")" 401
for p in "" /mcp; do is "about /mcp$p" "$(curl -s "$B/.well-known/oauth-protected-resource$p" | j resource)" "$B/mcp"; done
is "who signs in" "$(curl -s "$B/.well-known/oauth-authorization-server" | j issuer)" "$B"

# ---- registering
CB=https://claude.ai/api/mcp/auth_callback
reg() { curl -s -H 'content-type: application/json' -d "{\"client_name\":\"$2\",\"redirect_uris\":[\"$1\"]}" "$B/oauth/register"; }
CID=$(reg $CB Claude | j client_id); [[ ${#CID} == 36 ]] && ok "Claude registers" || bad "register" "$CID"
is "not from elsewhere" "$(reg https://evil.example/api/mcp/auth_callback Claude | j error)" invalid_redirect_uri
LID=$(reg http://localhost:1111/callback "Claude Code" | j client_id)

# ---- asking
V=$(openssl rand -hex 32); C=$(printf %s "$V" | openssl dgst -sha256 -binary | openssl base64 -A | tr '+/' '-_' | tr -d '=')
enc() { node -p 'encodeURIComponent(process.argv[1])' "$1"; }
ask() { echo "/oauth/authorize?response_type=code&client_id=$1&redirect_uri=$(enc "$2")&code_challenge=$C&code_challenge_method=S256&state=s%20%26t&scope=$(enc "${3:-read write}")&resource=$(enc "${4:-$B/mcp}")"; }
P=$(ask "$CID" "$CB")
like "signed out: log in first, then back" "$(curl -s -o /dev/null -w '%{redirect_url}' "$B$P")" "/login?next=%2Foauth%2Fauthorize"
get "$A" "$P" >/dev/null; shows "Connect Claude to Sketchroad?" && shows "$M" && shows claude.ai && ok "it asks, and says who and where" || bad "consent" "$(text | cut -c1-200)"
get "$A" "$(ask "$CID" https://claude.com/api/mcp/auth_callback)" >/dev/null; shows "This can’t be connected" && ok "another way back than registered: refused" || bad "redirect" ""
get "$A" "$(ask 11111111-1111-4111-8111-111111111111 "$CB")" >/dev/null; shows "This can’t be connected" && ok "an unknown app: refused" || bad "client" ""
like "without PKCE: sent back" "$(get "$A" "${P/code_challenge_method=S256/code_challenge_method=plain}")" "error=invalid_request"
like "for another server: sent back" "$(get "$A" "$(ask "$CID" "$CB" read https://other.example/mcp)")" "error=invalid_target"
get "$A" "$(ask "$LID" http://localhost:2222/callback)" >/dev/null; shows "an app on your computer" && shows "It calls itself “Claude Code”" && shows "localhost:2222" && ok "a program here may change its port, and is named as one" || bad "loopback" "$(text | cut -c1-200)"
r=$(post "$A" "$P" answer=no); like "not now" "$r" "error=access_denied"; like "with its state, and who says so" "$r" "state=s+%26t&iss=$(enc "$B")"
r=$(curl -s -o /dev/null -w '%{http_code}' -b "$A" -H 'Origin: https://evil.example' -d answer=yes "$B$P"); is "a yes from another page counts for nothing" "$r" 403
is "and nothing came of any of it" "$(q "select count(*) from \"OAuthCode\" where \"userId\"='$me'")" 0

yes() { post "$1" "$2" answer=yes | sed -E 's/.*[?&]code=([^&]+).*/\1/'; }
swap() { form /oauth/token grant_type=authorization_code "code=$1" "client_id=${3:-$CID}" "redirect_uri=${4:-$CB}" "code_verifier=${2:-$V}" "resource=$B/mcp"; }
K=$(yes "$A" "$P")
is "the wrong verifier" "$(swap "$K" wrong | j error)" invalid_grant
is "another app’s code" "$(swap "$K" "$V" "$LID" | j error)" invalid_grant
T=$(swap "$K"); AT=$(j access_token <<<"$T"); RT=$(j refresh_token <<<"$T")
like "a code becomes tokens" "$AT" sketchroad_at_
is "only hashes are kept" "$(q "select count(*) from \"ConnectionToken\" where hash like '%${AT: -20}%'")" 0

# ---- using it
NONE="{}"
rpc() { curl -s -H "Authorization: Bearer ${3:-$AT}" -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' -d "{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"$1\",\"params\":${2:-$NONE}}" "$B/mcp"; }
use() { rpc tools/call "{\"name\":\"$1\",\"arguments\":$2}" "${3:-$AT}"; }
is "hello" "$(rpc initialize '{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"t","version":"1"}}' | j result.protocolVersion)" 2025-06-18
is "a version it doesn’t know gets the newest it does" "$(rpc initialize '{"protocolVersion":"2030-01-01"}' | j result.protocolVersion)" 2025-11-25
is "six tools" "$(rpc tools/list | j result.tools.length)" 6
is "a notification gets no answer" "$(code -H "Authorization: Bearer $AT" -H 'content-type: application/json' -d '{"jsonrpc":"2.0","method":"notifications/initialized"}' "$B/mcp")" 202
is "no stream" "$(code -H "Authorization: Bearer $AT" "$B/mcp")" 405
is "not from another page" "$(code -H "Authorization: Bearer $AT" -H 'Origin: https://evil.example' -H 'content-type: application/json' -d '{}' "$B/mcp")" 403
is "a newer protocol: said so" "$(code -H "Authorization: Bearer $AT" -H 'mcp-protocol-version: 2030-01-01' -H 'content-type: application/json' -d '{}' "$B/mcp")" 400
is "not JSON" "$(code -H "Authorization: Bearer $AT" -H 'content-type: application/json' -d '{' "$B/mcp")" 400
is "an unknown tool" "$(use constructor '{}' | j error.code)" -32602

r=$(use save_roadmap '{"title":"Learn to sail","category":"travel","stops":[{"title":"Week 1: Knots","steps":["Bowline","Cleat hitch"]},{"title":"Week 2: On the water","day":"2027-05-01"}],"questions":["Which club?"]}')
like "a roadmap from the chat" "$(j result.structuredContent.url <<<"$r")" "$B/projects/learn-to-sail?view=roadmap"
is "drawn as a road" "$(q "select count(*) from \"RoadNode\" n join \"Roadmap\" r on r.id=n.\"roadmapId\" where r.\"userId\"='$me'")" 4
is "in its category" "$(q "select category from \"Thread\" where \"userId\"='$me' and slug='learn-to-sail'")" travel
get "$A" "/projects/learn-to-sail?view=roadmap" >/dev/null; shows Knots && shows "On the water" && ok "and it’s there in the app" || bad "app" ""
r=$(use save_items '{"project":"learn-to-sail","items":[{"kind":"todo","text":"Buy gloves"},{"kind":"note","text":"# Wind\nRight of way"},{"kind":"question","text":"Own boat?"}]}'); is "more into the project" "$(j result.structuredContent.saved <<<"$r")" 3
like "a day that is none" "$(use save_items '{"items":[{"kind":"todo","text":"x","day":"tomorrow"}]}' | j result.content.0.text)" "2027-01-31"
is "is an error it can put right" "$(use save_items '{"project":"nope","items":[{"kind":"todo","text":"x"}]}' | j result.isError)" true
r=$(use get_project '{"project":"learn-to-sail"}'); is "reading it back" "$(j result.structuredContent.roadmap.0.text <<<"$r")" "Week 1: Knots"
stop=$(j result.structuredContent.roadmap.0.id <<<"$r"); quest=$(q "select id from \"Item\" where \"userId\"='$me' and body='Which club?'")
is "the next stop" "$(use whats_next '{}' | j result.structuredContent.next_stops.0.id)" "$stop"
use finish_item "{\"id\":\"$stop\"}" >/dev/null; r=$(use get_project '{"project":"learn-to-sail"}')
is "ticking a stop" "$(j result.structuredContent.roadmap.0.done <<<"$r")$(j result.structuredContent.roadmap.0.steps.1.done <<<"$r")" truetrue
use finish_item "{\"id\":\"$stop\",\"done\":false}" >/dev/null; is "and opening it again" "$(use get_project '{"project":"learn-to-sail"}' | j result.structuredContent.roadmap.0.done)" false
like "a question needs an answer" "$(use finish_item "{\"id\":\"$quest\"}" | j result.content.0.text)" answer
use finish_item "{\"id\":\"$quest\",\"answer\":\"The small one\"}" >/dev/null; is "with one it’s done" "$(q "select status||resolution from \"Item\" where id='$quest'")" "DONEThe small one"

# ---- somebody else
P2=$(ask "$CID" "$CB" read); OT=$(swap "$(yes "$Bj" "$P2")" | j access_token)
is "sees none of it" "$(use list_projects '{}' "$OT" | j result.structuredContent.projects.length)" 0
is "nor by name" "$(use get_project '{"project":"learn-to-sail"}' "$OT" | j result.isError)" true
r=$(code -H "Authorization: Bearer $OT" -H 'content-type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"finish_item\",\"arguments\":{\"id\":\"$stop\"}}}" "$B/mcp")
is "allowed to read is not allowed to write" "$r" 403; like "and it’s told what to ask for" "$(grep -i www-auth "$D/head")" insufficient_scope
is "not even in a batch" "$(code -H "Authorization: Bearer $OT" -H 'content-type: application/json' -d "[{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"},{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\"params\":{\"name\":\"save_items\",\"arguments\":{\"items\":[{\"kind\":\"todo\",\"text\":\"x\"}]}}}]" "$B/mcp")" 403
is "it’s no key to the rest of the API" "$(code -H "Authorization: Bearer $AT" "$B/api/v1/projects")" 401

# ---- tokens over time
re() { form /oauth/token grant_type=refresh_token "refresh_token=$1" "client_id=${2:-$CID}"; }
is "not another app’s refresh token" "$(re "$RT" "$LID" | j error)" invalid_grant
is "a refresh token is no access token" "$(rpc ping '{}' "$RT" | j error.code)" -32000
T2=$(re "$RT"); AT2=$(j access_token <<<"$T2"); is "refreshing" "$(rpc ping '{}' "$AT2" | j id)" 7
like "the answer got lost: again is fine" "$(re "$RT" | j access_token)" sketchroad_at_
q "update \"ConnectionToken\" set \"usedAt\"=now() at time zone 'utc' - interval '10 minutes' where \"usedAt\" is not null and \"connectionId\" in (select id from \"Connection\" where \"userId\"='$me')" >/dev/null
is "an old one much later: stolen?" "$(re "$RT" | j error)" invalid_grant
is "then it all ends" "$(rpc ping '{}' "$AT2" | j error.code)" -32000
K=$(yes "$A" "$P"); AT=$(swap "$K" | j access_token); swap "$K" >/dev/null
is "a code used twice ends it too" "$(rpc ping | j error.code)" -32000
K=$(yes "$A" "$P"); q "update \"OAuthCode\" set \"expiresAt\"=now() at time zone 'utc' - interval '1 minute' where \"userId\"='$me' and \"usedAt\" is null" >/dev/null
is "a code that waited too long" "$(swap "$K" | j error)" invalid_grant
AT=$(swap "$(yes "$A" "$P")" | j access_token); q "update \"ConnectionToken\" set \"expiresAt\"=now() at time zone 'utc' - interval '1 minute' where not refresh and \"connectionId\" in (select id from \"Connection\" where \"userId\"='$me')" >/dev/null
is "an hour later" "$(rpc ping | j error.code)" -32000

# ---- the person decides
AT=$(swap "$(yes "$A" "$P")" | j access_token); id=$(q "select id from \"Connection\" where \"userId\"='$me' order by \"createdAt\" desc limit 1")
get "$A" /connections >/dev/null; shows Disconnect && shows Claude && ok "listed in Settings" || bad "settings" ""
act "$Bj" "/connections?/end" "id=$id" >/dev/null; is "nobody else can end it" "$(rpc ping | j id)" 7
act "$A" "/connections?/end" "id=$id" >/dev/null; is "disconnected: at once" "$(rpc ping | j error.code)" -32000
T=$(swap "$(yes "$A" "$P")"); AT=$(j access_token <<<"$T"); form /oauth/revoke "token=$AT" "client_id=$LID" >/dev/null; is "another app can’t sign it out" "$(rpc ping | j id)" 7
form /oauth/revoke "token=$(j refresh_token <<<"$T")" "client_id=$CID" >/dev/null; is "it signs itself out" "$(rpc ping | j error.code)" -32000
r=$(curl -s -o "$D/body" -w '%{http_code}' "$B/connect"); [[ $r == 200 ]] && shows "$B/mcp" && ok "how to, for everybody" || bad "connect page" "$r"
q "delete from \"User\" where id in ('$me','$other')" >/dev/null
is "gone with the account" "$(q "select count(*) from \"Connection\" where \"userId\" in ('$me','$other')")" 0
summary
