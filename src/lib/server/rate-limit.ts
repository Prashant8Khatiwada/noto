import { dev } from '$app/env';
import { db } from '#lib/server/db/client.js';

// Fixed-window counters in the database (RateLimit), so limits hold across
// restarts and servers. One atomic statement per hit.

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export type Limit = { ok: true; count: number } | { ok: false; count: number; retryAfter: number };

/** Counts one hit against `key`; ok is false once more than `max` hits fall in the window. */
export async function hit(key: string, max: number, windowMs: number): Promise<Limit> {
	const now = new Date();
	const resetAt = new Date(now.getTime() + windowMs);
	const [row] = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
		INSERT INTO "RateLimit" (key, count, "resetAt") VALUES (${key}, 1, ${resetAt}::timestamp)
		ON CONFLICT (key) DO UPDATE SET
			count = CASE WHEN "RateLimit"."resetAt" <= ${now}::timestamp THEN 1 ELSE "RateLimit".count + 1 END,
			"resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${now}::timestamp THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
		RETURNING count, "resetAt"`;
	if (Math.random() < 0.01) void sweep(now);
	if (row.count <= max) return { ok: true, count: row.count };
	return { ok: false, count: row.count, retryAfter: row.resetAt.getTime() - now.getTime() };
}

/** Hits so far in the current window, without counting one. */
export async function peek(key: string) {
	const row = await db.rateLimit.findUnique({ where: { key } });
	return row && row.resetAt > new Date() ? row.count : 0;
}

export const clear = (key: string) => db.rateLimit.deleteMany({ where: { key } });

const sweep = (now: Date) =>
	db.rateLimit
		.deleteMany({ where: { resetAt: { lt: new Date(now.getTime() - DAY) } } })
		.catch(() => {});

/** Per-address limits are looser in development so repeated test runs don't lock you out. */
export const perIp = (max: number) => (dev ? max * 10 : max);

export function waitMessage(ms: number) {
	const min = Math.ceil(ms / MINUTE);
	return min <= 1
		? 'Try again in a minute.'
		: min < 90
			? `Try again in ${min} minutes.`
			: `Try again in ${Math.ceil(min / 60)} hours.`;
}

// AI calls: it's the user's key and the user's money, so a guard against runaway clicks
export const AI_LIMITS = { burst: 30, burstWindow: 5 * MINUTE, daily: 300 };
export const aiDayKey = (userId: string, day: string) => `ai:day:${userId}:${day}`;
