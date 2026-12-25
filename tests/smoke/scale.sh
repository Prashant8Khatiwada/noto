#!/usr/bin/env bash
# Scale: the job queue (claim, retry, give up, reclaim), error reports, search indexes.
# The job checks need the dev server started with CRON_SECRET (set SECRET to match).
. "$(dirname "$0")/lib.sh"
SECRET=${SECRET:-smoke-cron-secret-0123456789}
run() { curl -s -X POST -H "Authorization: Bearer $SECRET" "$B/cron/jobs"; }
job() { q "insert into \"Job\" (id, type, payload, \"runAt\", \"updatedAt\" $3) values (gen_random_uuid(), '$1', '$2'::jsonb, now() at time zone 'utc' - interval '1 second', now() $4) returning id"; }

echo "== jobs"
r=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$B/cron/jobs"); [[ $r == 401 ]] && ok "no secret: 401" || bad "anon" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Authorization: Bearer nope' "$B/cron/jobs"); [[ $r == 401 ]] && ok "wrong secret: 401" || bad "wrong" "$r"
r=$(run)
if [[ $r == *'"done"'* ]]; then
  ok "runner answers"
  J1=$(job nope '{}' | head -1)
  J2=$(job digest '{"userId":"00000000-0000-0000-0000-000000000000","day":"2026-01-01"}' | head -1)
  J3=$(job nope '{}' ', "maxAttempts"' ', 1' | head -1)
  J4=$(job digest '{"userId":"00000000-0000-0000-0000-000000000000","day":"2026-01-01"}' ', status, "lockedUntil", attempts' ", 'RUNNING', now() at time zone 'utc' - interval '1 minute', 1" | head -1)
  run >/dev/null
  [[ $(q "select status||','||attempts||','||(\"runAt\" > now() at time zone 'utc') from \"Job\" where id='$J1'") == 'QUEUED,1,true' ]] && ok "failure retries later" || bad "retry" "$(q "select status, attempts, \"lastError\" from \"Job\" where id='$J1'")"
  [[ $(q "select \"lastError\" from \"Job\" where id='$J1'") == *'No handler'* ]] && ok "keeps the error" || bad "lastError" ""
  [[ $(q "select status from \"Job\" where id='$J2'") == DONE ]] && ok "job for a deleted account just finishes" || bad "done" "$(q "select status, \"lastError\" from \"Job\" where id='$J2'")"
  [[ $(q "select status from \"Job\" where id='$J3'") == FAILED ]] && ok "gives up after max attempts" || bad "failed" ""
  [[ $(q "select status||','||attempts from \"Job\" where id='$J4'") == 'DONE,2' ]] && ok "reclaims a job whose runner died" || bad "reclaim" "$(q "select status, attempts from \"Job\" where id='$J4'")"
  q "delete from \"Job\" where id in ('$J1','$J2','$J3','$J4')" >/dev/null
else
  bad "runner (start the dev server with CRON_SECRET=$SECRET)" "$r"
fi

echo "== invites don't queue email when email is off"
post "$A" /register "name=Scale A" "email=scale-$TS@example.com" "password=password123" >/dev/null
post "$Bj" /register "name=Scale B" "email=scale-b-$TS@example.com" "password=password123" >/dev/null
post "$A" '/projects?/create' "title=Scale test" >/dev/null
n0=$(q "select count(*) from \"Job\" where type='invite-email'")
act "$A" '/projects/scale-test?/invite' "email=scale-b-$TS@example.com" "role=VIEWER" >/dev/null
[[ $(q "select count(*) from \"Job\" where type='invite-email'") == "$n0" ]] && ok "no email job without email" || bad "invite job" ""

echo "== errors"
REF="t${TS: -6}"
r=$(curl -s -o /dev/null -w '%{http_code}' -H 'content-type: application/json' -d "{\"ref\":\"$REF\",\"message\":\"boom\",\"route\":\"/today\"}" "$B/errors")
[[ $r == 204 && $(q "select source||','||message from \"ErrorLog\" where ref='$REF'") == 'browser,boom' ]] && ok "browser error recorded" || bad "report" "$r"
r=$(curl -s -o /dev/null -w '%{http_code}' -H 'content-type: application/json' -d '{"ref":"<script>","message":"x"}' "$B/errors"); [[ $r == 400 ]] && ok "bad report refused" || bad "bad report" "$r"
n0=$(q "select count(*) from \"ErrorLog\"")
r=$(get "$A" /no-such-page); [[ $r == 404* ]] && shows "This road leads nowhere" && ok "friendly 404" || bad "404" "$r"
[[ $(q "select count(*) from \"ErrorLog\"") == "$n0" ]] && ok "404s aren't logged as errors" || bad "404 logged" ""
q "delete from \"ErrorLog\" where ref='$REF'" >/dev/null

echo "== search indexes"
[[ $(q "select count(*) from pg_indexes where indexname in ('Item_body_trgm_idx','Decision_title_trgm_idx','Decision_reasoning_trgm_idx')") == 3 ]] && ok "trigram indexes exist" || bad "indexes" ""
plan=$(psql -d "$DB" -Atc "set enable_seqscan = off; explain select id from \"Item\" where body ilike '%tomato%'")
[[ $plan == *Item_body_trgm_idx* ]] && ok "contains-search can use the index" || bad "plan" "$plan"

summary
