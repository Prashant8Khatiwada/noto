# Running Sketchroad

Everything below is optional. Without it the app works; the feature is just off. For
people other than yourself, set up email: without it nobody can reset a password.

| Setting                         | Turns on                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| `ENCRYPTION_KEY`                | AI settings (keys are stored encrypted). `openssl rand -base64 32`                          |
| `RESEND_API_KEY` + `EMAIL_FROM` | Email (the daily digest). Sent over Resend's HTTP API with plain `fetch`, no extra package. |
| `CRON_SECRET`                   | The digest check, `POST /cron/digest`                                                       |
| `APP_URL`                       | Links in emails, e.g. `https://sketchroad.example.com`                                      |

## Forgotten passwords

"Forgot your password?" on the login page sends a link that works once, for an hour. It
needs email **and** `APP_URL`: the link's address is never taken from the request. The
email goes out at once; if that fails, the job queue tries again. While developing without
email, the link is written to the server's output instead.

## Sketchroad's own account and roadmaps

`scripts/official/roads.ts` holds the roadmaps that Sketchroad publishes itself. To open the
account and put them in Explore, once the database is migrated:

```sh
pnpm official hello@your-domain
```

It prints a link to choose the account's password, which works for an hour (after that:
"Forgot your password?"). Run it again after adding a roadmap: those already published are
left alone, so changes made in the app stay. For the live site, run it on your own computer
with the live settings in front, since it needs the development packages:
`DATABASE_URL=… APP_URL=https://… pnpm official hello@your-domain`

Roads of this account carry a small mark, and only it can publish under the name "Sketchroad".

## Daily digest

People switch it on in Settings → Reminders and pick an hour; their time zone
comes from their browser. Something has to call the check every 15 minutes or so:

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://sketchroad.example.com/cron/digest
```

Any scheduler works (cron, a platform's scheduled jobs, GitHub Actions). Each
person gets at most one digest a day, at or after their hour; empty days send
nothing and still count as done. A failed send is retried at the next check.

The browser nudge (Settings → Reminders) needs none of this: it runs in the
open tab and is stored in that browser.

## Files

Images and files added to lines live in the database (`Attachment`), so a
database backup includes them. 5 MB a file, 200 MB a person.

## Background jobs

Emails (digests, invite notices) go through a job queue in Postgres (`Job`).
`POST /cron/digest` queues digests and runs due jobs; `POST /cron/jobs` just runs
due jobs. Both need `Authorization: Bearer $CRON_SECRET`. Failed jobs retry
with backoff (2, 4, 8… minutes) up to 5 times, then stay `FAILED` with
`lastError` for a look. Several runners can work at once.

## Errors

Unexpected server errors and browser crashes go in `ErrorLog` with a short
`ref` that the error page shows. To look one up:

```sh
psql "$DATABASE_URL" -c "select * from \"ErrorLog\" where ref = 'k3m9…'"
```

404s and deliberate errors are not logged.

## Search

Search uses `contains` (ILIKE) backed by trigram indexes (`pg_trgm`) on
lines and decisions, so it stays fast as notes grow.

## Backups

`pnpm db:backup` writes `../noto-backups/noto-<time>.dump`, checks it can be
read, and keeps the newest 14 (`KEEP`, `BACKUP_DIR` to change). Run it daily
from a scheduler. Files live in the database, so they're included.

Restore into a new database, check it, then switch `DATABASE_URL`:

```sh
createdb noto_restore && pg_restore --no-owner -d noto_restore noto-….dump
```

Before every migration, take a named backup too. Migrations are additive;
never `prisma migrate reset`.
