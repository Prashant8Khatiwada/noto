import { error, json, type RequestEvent } from '@sveltejs/kit';
import type { z } from 'zod';
import { aiConfig } from '#lib/server/repositories/ai-settings.js';
import { AI_LIMITS, aiDayKey, DAY, hit } from '#lib/server/rate-limit.js';
import { AiError, type AiConfig } from './client.js';

/** A burst limit and a daily limit, both kept in the database. Null when allowed. */
export async function rateLimited(userId: string) {
	const burst = await hit(`ai:burst:${userId}`, AI_LIMITS.burst, AI_LIMITS.burstWindow);
	if (!burst.ok) return 'Too many AI requests. Wait a few minutes.';
	const day = new Date().toISOString().slice(0, 10);
	const daily = await hit(aiDayKey(userId, day), AI_LIMITS.daily, DAY);
	if (!daily.ok) return `That's the daily limit of ${AI_LIMITS.daily} AI requests. More tomorrow.`;
	return null;
}

type Ctx<T> = { userId: string; cfg: AiConfig; body: T; event: RequestEvent };

/** POST handler for an AI feature: auth, key, body validation, errors. */
export function aiEndpoint<S extends z.ZodType>(
	schema: S,
	run: (ctx: Ctx<z.infer<S>>) => Promise<unknown>
) {
	return async (event: RequestEvent) => {
		const user = event.locals.user;
		if (!user) error(401, 'Not logged in');
		const cfg = await aiConfig(user.id);
		if (!cfg) return json({ message: 'Set up AI in Settings first.' }, { status: 400 });

		const parsed = schema.safeParse(await event.request.json().catch(() => null));
		if (!parsed.success) return json({ message: 'Bad request' }, { status: 400 });
		const limited = await rateLimited(user.id);
		if (limited) return json({ message: limited }, { status: 429 });
		try {
			return json(await run({ userId: user.id, cfg, body: parsed.data, event }));
		} catch (e) {
			if (e instanceof AiError) return json({ message: e.message }, { status: 502 });
			throw e;
		}
	};
}
