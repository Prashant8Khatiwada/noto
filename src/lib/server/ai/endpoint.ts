import { error, json, type RequestEvent } from '@sveltejs/kit';
import type { z } from 'zod';
import { aiConfig } from '#lib/server/repositories/ai-settings.js';
import { AiError, type AiConfig } from './client.js';

// A guard against runaway clicks: it's the user's key and the user's money.
const WINDOW_MS = 5 * 60_000;
const MAX_CALLS = 30;
const calls = new Map<string, number[]>();

function rateLimited(userId: string) {
	const now = Date.now();
	const recent = (calls.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
	if (recent.length >= MAX_CALLS) return true;
	recent.push(now);
	calls.set(userId, recent);
	return false;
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
		if (rateLimited(user.id)) {
			return json({ message: 'Too many AI requests. Wait a few minutes.' }, { status: 429 });
		}
		try {
			return json(await run({ userId: user.id, cfg, body: parsed.data, event }));
		} catch (e) {
			if (e instanceof AiError) return json({ message: e.message }, { status: 502 });
			throw e;
		}
	};
}
