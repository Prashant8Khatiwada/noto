# Running Noto

Everything below is optional. Without it the app works; the feature is just off.

| Setting                         | Turns on                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------- |
| `ENCRYPTION_KEY`                | AI settings (keys are stored encrypted). `openssl rand -base64 32`                          |
| `RESEND_API_KEY` + `EMAIL_FROM` | Email (the daily digest). Sent over Resend's HTTP API with plain `fetch`, no extra package. |
| `CRON_SECRET`                   | The digest check, `POST /cron/digest`                                                       |
| `APP_URL`                       | Links in emails, e.g. `https://noto.example.com`                                            |

## Daily digest

People switch it on in Settings → Reminders and pick an hour; their time zone
comes from their browser. Something has to call the check every 15 minutes or so:

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://noto.example.com/cron/digest
```

Any scheduler works (cron, a platform's scheduled jobs, GitHub Actions). Each
person gets at most one digest a day, at or after their hour; empty days send
nothing and still count as done. A failed send is retried at the next check.

The browser nudge (Settings → Reminders) needs none of this: it runs in the
open tab and is stored in that browser.

## Files

Images and files added to lines live in the database (`Attachment`), so a
database backup includes them. 5 MB a file, 200 MB a person.

## Backups

Before every migration: `pg_dump -Fc "$DATABASE_URL" -f noto-backups/<name>.dump`.
Migrations are additive; never `prisma migrate reset`.
