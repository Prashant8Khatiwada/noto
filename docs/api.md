# Sketchroad API and webhooks

Make a personal access token under **Account → API & webhooks**. It acts as you,
so keep it secret; revoke it there at any time. Only a hash is stored.

All requests: `Authorization: Bearer sketchroad_…`, JSON in and out. Errors are
`{ "error": "…" }` with a 4xx status. Limit: 120 requests a minute per token
(429 with `Retry-After` past that).

| Method | Path                | Notes                                                                                                                            |
| ------ | ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/v1/items`     | `type=note\|todo\|question`, `status=open\|done\|dropped`, `project=<slug>`, `tag=`, `limit=1..100` (50), `before=<next>`        |
| POST   | `/api/v1/items`     | `{ text, project?, day?: "YYYY-MM-DD", timeZone?: "Europe/Berlin" }`; text uses the writing-box syntax. 201 `{ created: [ids] }` |
| GET    | `/api/v1/items/:id` | one item with its steps                                                                                                          |
| PATCH  | `/api/v1/items/:id` | `{ status: "open"\|"done"\|"dropped", resolution? }`; a question needs `resolution` to be done                                   |
| GET    | `/api/v1/projects`  | most recently active first                                                                                                       |
| GET    | `/api/v1/decisions` | `project=<slug>`                                                                                                                 |

Lists are newest first; when `next` is not null, pass it as `before` for the next page.

```sh
curl https://your-sketchroad/api/v1/items \
  -H "Authorization: Bearer $NOTO_TOKEN" -H "content-type: application/json" \
  -d '{"text": "[ ] Renew passport @fri #move\n  photo\n  form"}'
```

## Webhooks

Add a URL (https; private and local network addresses are refused outside
development) and pick events: `item.created`, `item.closed`, `decision.created`.
**Test** sends a `ping`. Deliveries go through the job queue (`/cron/jobs`) and
are retried with backoff (about half an hour in all) until the URL answers 2xx.

Each POST body is `{ "event", "at", "data" }` with headers `Sketchroad-Event` and
`Sketchroad-Signature: t=<unix seconds>,v1=<hex>`, where `v1` is HMAC-SHA256 of
`t + "." + rawBody` with the webhook's signing secret (shown once). Reject
requests whose `t` is more than 5 minutes old.

```js
const [t, v1] = header.match(/t=(\d+),v1=(\w+)/).slice(1);
const ok =
	crypto.timingSafeEqual(
		Buffer.from(v1, 'hex'),
		crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest()
	) && Date.now() / 1000 - Number(t) < 300;
```
