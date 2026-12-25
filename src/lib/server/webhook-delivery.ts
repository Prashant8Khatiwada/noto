import { createHmac } from 'node:crypto';
import { lookup } from 'node:dns';
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import type { LookupFunction } from 'node:net';
import { dev } from '$app/env';
import { isPrivateAddress } from '#lib/server/ip.js';
import { db } from '#lib/server/db/client.js';
import { targetProblem } from '#lib/server/webhook-target.js';

// Sends one event to one webhook. Run by the job queue, which retries failures.
// Signature: Sketchroad-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type WebhookJob = { webhookId: string; event: string; data: Json; at: string };

export function sign(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
	const v1 = createHmac('sha256', secret).update(`${t}.${body}`).digest('hex');
	return `t=${t},v1=${v1}`;
}

/**
 * Looks a host up and lets only public addresses through. Checked here, at the moment of
 * connecting: a name can point somewhere else than when targetProblem() looked.
 */
const publicOnly: LookupFunction = (host, options, done) =>
	lookup(host, { ...options, all: true }, (e, found) => {
		if (e) return done(e, '');
		if (!dev && found.some((a) => isPrivateAddress(a.address)))
			return done(new Error('That address is on a private network'), '');
		if (options.all) return done(null, found);
		done(null, found[0].address, found[0].family);
	});

/** Sends it and gives the status. Redirects are not followed, the answer isn't read. */
function post(url: string, body: string, headers: Record<string, string>) {
	return new Promise<number>((resolve, reject) => {
		const send = url.startsWith('https:') ? https : http;
		const req = send(
			url,
			{
				method: 'POST',
				headers: { ...headers, 'content-length': Buffer.byteLength(body) },
				lookup: publicOnly,
				signal: AbortSignal.timeout(5000)
			},
			(res) => {
				resolve(res.statusCode ?? 0);
				res.destroy();
			}
		);
		req.on('error', reject);
		req.end(body);
	});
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
		status = await post(hook.url, body, {
			'content-type': 'application/json',
			'user-agent': 'Sketchroad-Webhooks/1',
			'sketchroad-event': job.event,
			'sketchroad-signature': sign(hook.secret, body)
		});
	} finally {
		await db.webhook.update({
			where: { id: hook.id },
			data: { lastStatus: status, lastAt: new Date() }
		});
	}
	if (status < 200 || status >= 300) throw new Error(`Webhook answered ${status || 'nothing'}`);
}
