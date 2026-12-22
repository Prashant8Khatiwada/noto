import { createHmac } from 'node:crypto';
import { db } from '#lib/server/db/client.js';
import { targetProblem } from '#lib/server/webhook-target.js';

// Sends one event to one webhook. Run by the job queue, which retries failures.
// Signature: Noto-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type WebhookJob = { webhookId: string; event: string; data: Json; at: string };

export function sign(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
	const v1 = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
	return `t=${t},v1=${v1}`;
}

export async function deliver(job: WebhookJob) {
	const hook = await db.webhook.findUnique({ where: { id: job.webhookId } });
	if (!hook || !hook.active) return; // deleted or paused since
	const problem = await targetProblem(hook.url);
	if (problem) {
		await db.webhook.update({
			where: { id: hook.id },
			data: { lastStatus: 0, lastAt: new Date() }
		});
		throw new Error(`Not sent: ${problem}`);
	}
	const body = JSON.stringify({ event: job.event, at: job.at, data: job.data });
	let status = 0;
	try {
		const res = await fetch(hook.url, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'user-agent': 'Noto-Webhooks/1',
				'noto-event': job.event,
				'noto-signature': sign(hook.secret, body)
			},
			body,
			redirect: 'manual',
			signal: AbortSignal.timeout(5000)
		});
		status = res.status;
		await res.body?.cancel();
	} finally {
		await db.webhook.update({
			where: { id: hook.id },
			data: { lastStatus: status, lastAt: new Date() }
		});
	}
	if (status < 200 || status >= 300) throw new Error(`Webhook answered ${status || 'nothing'}`);
}
