#!/usr/bin/env bash
# Public API (tokens, items, projects, decisions, limits) and webhooks (signed
# delivery through the job queue). Needs the dev server started with CRON_SECRET.
. "$(dirname "$0")/lib.sh"
SECRET=${SECRET:-smoke-cron-secret-0123456789}
PORT=${HOOK_PORT:-4599}
jobs_run() { curl -s -X POST -H "Authorization: Bearer $SECRET" "$B/cron/jobs" >/dev/null; }
# api TOKEN METHOD PATH [JSON]: prints "status" and leaves the body in $D/api
api() { local a=(-s -o "$D/api" -w '%{http_code}' -X "$2" -H "Authorization: Bearer $1" "$B$3")
  [[ -n ${4:-} ]] && a+=(-H 'content-type: application/json' --data "$4"); curl "${a[@]}"; }
js() { node -e "const d=JSON.parse(require('fs').readFileSync('$D/api','utf8'));console.log($1)"; }

post "$A" /register "name=Api A" "email=api-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Api B" "email=api-b-$TS@example.com" "password=password123" >/dev/null
UA=$(q "select id from \"User\" where email='api-$TS@example.com'")

echo "== tokens"
r=$(curl -s -o /dev/null -w '%{http_code}' "$B/api/v1/items"); [[ $r == 401 ]] && ok "no token: 401" || bad "anon" "$r"
r=$(api "noto_$(printf 'x%.0s' {1..43})" GET /api/v1/items); [[ $r == 401 && $(js d.error) == *'Bearer'* ]] && ok "unknown token: 401 with a JSON error" || bad "bad token" "$r"
T=$(act "$A" '/developers?/createToken' "name=Smoke script" | grep -o 'sketchroad_[A-Za-z0-9_-]\{43\}' | head -1)
[[ -n $T ]] && ok "token shown once on creation" || bad "token" ""
[[ $(q "select count(*) from \"ApiToken\" where \"tokenHash\"='$T'") == 0 && $(q "select last4 from \"ApiToken\" where \"userId\"='$UA'") == "${T: -4}" ]] && ok "only a hash is stored" || bad "hash" ""
act "$A" '/developers?/createToken' "name=" | grep -q 'Give the token a name' && ok "a name is required" || bad "name" ""
TB=$(act "$Bj" '/developers?/createToken' "name=B" | grep -o 'sketchroad_[A-Za-z0-9_-]\{43\}' | head -1)

echo "== items"
r=$(api "$T" POST /api/v1/items '{"text":"[ ] API task @fri +api\n  step one\nNote from the API +api"}')
[[ $r == 201 && $(js d.created.length) == 2 ]] && ok "POST makes items from capture syntax" || bad "create" "$r $(cat "$D/api")"
ID=$(js d.created[0])
r=$(api "$T" GET '/api/v1/items?tag=api')
[[ $r == 200 && $(js d.items.length) == 2 ]] && ok "GET filters by tag" || bad "list" "$r $(cat "$D/api")"
api "$T" GET "/api/v1/items/$ID" >/dev/null
[[ $(js "d.type+','+d.status+','+d.steps.length+','+d.steps[0].body") == 'todo,open,1,step one' ]] && ok "an item with its steps" || bad "item" "$(cat "$D/api")"
[[ $(js d.day) =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] && ok "@fri sets the day" || bad "day" "$(js d.day)"
r=$(api "$T" GET '/api/v1/items?type=note&limit=1'); [[ $(js "d.items.length+','+d.items[0].type") == '1,note' ]] && ok "type and limit" || bad "type" "$(cat "$D/api")"
r=$(api "$T" GET '/api/v1/items?limit=1'); NEXT=$(js d.next)
api "$T" GET "/api/v1/items?limit=1&before=$NEXT" >/dev/null; [[ $(js d.items[0].body) == 'API task'* ]] && ok "the next cursor pages on" || bad "paging" "$(cat "$D/api")"
r=$(api "$T" PATCH "/api/v1/items/$ID" '{"status":"done"}'); [[ $r == 200 && $(js d.status) == done ]] && ok "PATCH ticks it off" || bad "patch" "$r $(cat "$D/api")"
NOTE=$(q "select id from \"Item\" where \"userId\"='$UA' and type='NOTE' limit 1")
r=$(api "$T" PATCH "/api/v1/items/$NOTE" '{"status":"done"}'); [[ $r == 404 ]] && ok "notes have no status" || bad "note patch" "$r"
r=$(api "$TB" GET "/api/v1/items/$ID"); [[ $r == 404 ]] && ok "another account's item: 404" || bad "leak" "$r"
r=$(api "$TB" PATCH "/api/v1/items/$ID" '{"status":"open"}'); [[ $r == 404 ]] && ok "another account can't change it" || bad "leak patch" "$r"
r=$(api "$T" POST /api/v1/items '{"text":"x","project":"nope"}'); [[ $r == 404 ]] && ok "unknown project: 404" || bad "project" "$r"
r=$(api "$T" POST /api/v1/items 'not json'); [[ $r == 400 ]] && ok "bad JSON: 400" || bad "json" "$r"
r=$(api "$T" POST /api/v1/items '{"text":"x","timeZone":"Mars/Base"}'); [[ $r == 400 ]] && ok "unknown time zone: 400" || bad "tz" "$r"
r=$(api "$T" GET '/api/v1/items?limit=500'); [[ $r == 400 ]] && ok "limit is capped" || bad "limit" "$r"

echo "== projects and decisions"
post "$A" '/projects?/create' "title=Api project" >/dev/null
r=$(api "$T" POST /api/v1/items '{"text":"Filed by API","project":"api-project"}'); [[ $r == 201 ]] && ok "POST into a project" || bad "into project" "$r"
api "$T" GET /api/v1/projects >/dev/null; [[ $(js "d.projects.map(p=>p.slug).join(',')") == *api-project* ]] && ok "GET projects" || bad "projects" "$(cat "$D/api")"
api "$T" GET '/api/v1/items?project=api-project' >/dev/null; [[ $(js d.items[0].body) == 'Filed by API' ]] && ok "items by project" || bad "by project" ""
r=$(api "$T" GET /api/v1/decisions); [[ $r == 200 && $(js 'Array.isArray(d.decisions)') == true ]] && ok "GET decisions" || bad "decisions" "$r"
api "$TB" GET /api/v1/projects >/dev/null; [[ $(js "d.projects.map(p=>p.slug).join(',')") != *api-project* ]] && ok "B sees only B's projects" || bad "B projects" "$(cat "$D/api")"

echo "== limits and revoking"
TID=$(q "select id from \"ApiToken\" where \"userId\"='$UA'")
q "update \"RateLimit\" set count=120 where key='api:$TID'" >/dev/null
r=$(curl -s -o /dev/null -D "$D/h" -w '%{http_code}' -H "Authorization: Bearer $T" "$B/api/v1/projects")
[[ $r == 429 ]] && grep -qi '^retry-after' "$D/h" && ok "121st request in a minute: 429 with Retry-After" || bad "429" "$r"
q "delete from \"RateLimit\" where key='api:$TID'" >/dev/null
act "$A" '/developers?/revokeToken' "id=$TID" >/dev/null
r=$(api "$T" GET /api/v1/projects); [[ $r == 401 ]] && ok "revoked token: 401" || bad "revoke" "$r"
act "$Bj" '/developers?/revokeToken' "id=$TID" | grep -q 'Token not found' && ok "can't revoke another account's token" || bad "revoke other" ""

echo "== webhooks"
RECV="$D/hooks"; mkdir -p "$RECV"
node -e "
let n=0;require('http').createServer((q,s)=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>{n++;
require('fs').writeFileSync('$RECV/'+n+'.body',b);require('fs').writeFileSync('$RECV/'+n+'.sig',q.headers['sketchroad-signature']||'');
require('fs').writeFileSync('$RECV/'+n+'.event',q.headers['sketchroad-event']||'');s.end('ok')})}).listen($PORT)" &
RPID=$!; trap 'kill $RPID 2>/dev/null; rm -rf "$D"' EXIT; sleep 0.5
act "$A" '/developers?/addWebhook' "url=ftp://example.com/x" "events=item.created" | grep -q 'https' && ok "only http(s) URLs" || bad "ftp" ""
act "$A" '/developers?/addWebhook' "url=http://localhost:$PORT/hook" | grep -q 'Pick at least one event' && ok "an event is required" || bad "no events" ""
S=$(act "$A" '/developers?/addWebhook' "url=http://localhost:$PORT/hook" "events=item.created" "events=item.closed" "events=bogus" | grep -o 'whsec_[A-Za-z0-9_-]\{32\}' | head -1)
[[ -n $S ]] && ok "signing secret shown on creation" || bad "secret" ""
[[ $(q "select array_to_string(events, ',') from \"Webhook\" where \"userId\"='$UA'") == 'item.created,item.closed' ]] && ok "unknown events are dropped" || bad "events" "$(q "select events from \"Webhook\" where \"userId\"='$UA'")"
HID=$(q "select id from \"Webhook\" where \"userId\"='$UA'")
T2=$(act "$A" '/developers?/createToken' "name=Hooks" | grep -o 'sketchroad_[A-Za-z0-9_-]\{43\}' | head -1)
api "$T2" POST /api/v1/items '{"text":"[ ] Hooked task"}' >/dev/null
HTID=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$D/api','utf8')).created[0])")
[[ $(q "select count(*) from \"Job\" where type='webhook' and payload->>'webhookId'='$HID' and status='QUEUED'") == 1 ]] && ok "a new item queues a delivery" || bad "queued" ""
jobs_run; sleep 0.3
if [[ -f $RECV/1.body ]]; then
  [[ $(cat "$RECV/1.event") == item.created ]] && grep -q '"body":"Hooked task"' "$RECV/1.body" && ok "delivered: item.created with the item" || bad "payload" "$(cat "$RECV/1.body")"
  SIG=$(cat "$RECV/1.sig"); TSIG=${SIG#t=}; TSIG=${TSIG%%,*}
  WANT=$(printf '%s' "$TSIG.$(cat "$RECV/1.body")" | openssl dgst -sha256 -hmac "$S" | awk '{print $NF}')
  [[ $SIG == "t=$TSIG,v1=$WANT" ]] && ok "the signature checks out" || bad "signature" "$SIG vs $WANT"
else bad "delivered (start the dev server with CRON_SECRET=$SECRET)" "nothing received"; fi
[[ $(q "select \"lastStatus\" from \"Webhook\" where id='$HID'") == 200 ]] && ok "last status recorded" || bad "lastStatus" ""
api "$T2" PATCH "/api/v1/items/$HTID" '{"status":"done"}' >/dev/null; jobs_run; sleep 0.3
[[ $(cat "$RECV/2.event" 2>/dev/null) == item.closed ]] && ok "ticking off sends item.closed" || bad "closed" ""
act "$A" '/developers?/pingWebhook' "id=$HID" >/dev/null; jobs_run; sleep 0.3
[[ $(cat "$RECV/3.event" 2>/dev/null) == ping ]] && ok "Test sends a ping" || bad "ping" ""
act "$A" '/developers?/toggleWebhook' "id=$HID" "active=" >/dev/null
n0=$(q "select count(*) from \"Job\" where type='webhook'")
api "$T2" POST /api/v1/items '{"text":"While paused"}' >/dev/null
[[ $(q "select count(*) from \"Job\" where type='webhook'") == "$n0" ]] && ok "paused: nothing queued" || bad "paused" ""
act "$Bj" '/developers?/deleteWebhook' "id=$HID" | grep -q 'Webhook not found' && ok "can't delete another account's webhook" || bad "delete other" ""
q "update \"Webhook\" set active=true, url='http://localhost:$((PORT-1))/dead' where id='$HID'" >/dev/null
api "$T2" POST /api/v1/items '{"text":"Nobody listening"}' >/dev/null; jobs_run
[[ $(q "select status||','||(\"lastError\" is not null) from \"Job\" where type='webhook' and payload->>'webhookId'='$HID' order by \"createdAt\" desc limit 1") == 'QUEUED,true' ]] && ok "an unreachable URL is retried later" || bad "retry" "$(q "select status, \"lastError\" from \"Job\" where type='webhook' order by \"createdAt\" desc limit 1")"
act "$A" '/developers?/deleteWebhook' "id=$HID" >/dev/null
[[ $(q "select count(*) from \"Webhook\" where id='$HID'") == 0 ]] && ok "webhook deleted" || bad "delete" ""
q "update \"Job\" set \"runAt\"=now() at time zone 'utc' - interval '1 second' where type='webhook' and payload->>'webhookId'='$HID' and status='QUEUED'" >/dev/null
jobs_run
[[ $(q "select status from \"Job\" where type='webhook' and payload->>'webhookId'='$HID' order by \"createdAt\" desc limit 1") == DONE ]] && ok "a deleted webhook's jobs just finish" || bad "deleted job" ""
q "delete from \"Job\" where type='webhook' and payload->>'webhookId'='$HID'" >/dev/null

echo "== every line once"
act "$A" '/items?/capture' "text=$(printf 'page %s\n' 1 2 3 4 5 6)" >/dev/null
q "update \"Item\" set \"createdAt\"='2031-01-01' where \"userId\"='$(q "select \"userId\" from \"Item\" where body='page 1' order by \"createdAt\" desc limit 1")' and body like 'page _'" >/dev/null
seen=""; c=""; for i in 1 2 3; do api "$T2" GET "/api/v1/items?limit=2$c" >/dev/null; seen="$seen $(js 'd.items.map(i=>i.body).join(" ")')"; c="&before=$(js d.next)"; done
r=$(echo $seen | tr ' ' '\n' | grep -c '^[1-6]$'); u=$(echo $seen | tr ' ' '\n' | grep '^[1-6]$' | sort -u | wc -l | tr -d ' '); [[ $r == 6 && $u == 6 ]] && ok "lines written at the same moment aren't skipped" || bad "paging" "$seen"

summary
