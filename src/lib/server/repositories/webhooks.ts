import { randomBytes } from 'node:crypto';
import { db } from '#lib/server/db/client.js';
import { enqueue } from '#lib/server/jobs.js';
import type { Json } from '#lib/server/webhook-delivery.js';

export const WEBHOOK_EVENTS = ['item.created', 'item.closed', 'decision.created'] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number] | 'ping';
export const MAX_WEBHOOKS = 5;

export function listWebhooks(userId: string) {
	return db.webhook.findMany({
		where: { userId },
		orderBy: { createdAt: 'asc' },
		select: {
			id: true,
			url: true,
			events: true,
			active: true,
			lastStatus: true,
			lastAt: true,
			createdAt: true
		}
	});
}

/** Returns the signing secret: shown once. */
export async function createWebhook(userId: string, url: string, events: string[]) {
	if ((await db.webhook.count({ where: { userId } })) >= MAX_WEBHOOKS) return null;
	const secret = `whsec_${randomBytes(24).toString('base64url')}`;
	const hook = await db.webhook.create({
		data: { userId, url, events, secret },
		select: { id: true }
	});
	return { id: hook.id, secret };
}

export async function deleteWebhook(userId: string, id: string) {
	const { count } = await db.webhook.deleteMany({ where: { id, userId } });
	return count > 0;
}

export async function setWebhookActive(userId: string, id: string, active: boolean) {
	const { count } = await db.webhook.updateMany({ where: { id, userId }, data: { active } });
	return count > 0;
}

export async function pingWebhook(userId: string, id: string) {
	const hook = await db.webhook.findFirst({ where: { id, userId }, select: { id: true } });
	if (!hook) return false;
	await enqueue('webhook', {
		webhookId: hook.id,
		event: 'ping',
		data: { message: 'Hello from Sketchroad' },
		at: new Date().toISOString()
	});
	return true;
}

/**
 * Queues `event` for each of the user's active webhooks that listens for it.
 * Never throws: a webhook problem must not break what the user was doing.
 */
export async function emit(userId: string, event: WebhookEvent, data: Json[]) {
	if (!data.length) return;
	try {
		const hooks = await db.webhook.findMany({
			where: { userId, active: true, events: { has: event } },
			select: { id: true }
		});
		const at = new Date().toISOString();
		for (const h of hooks)
			for (const d of data) await enqueue('webhook', { webhookId: h.id, event, data: d, at });
	} catch (e) {
		console.error('webhook emit failed', e);
	}
}
