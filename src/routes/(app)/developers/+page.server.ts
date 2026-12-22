import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { API_LIMIT } from '#lib/server/api.js';
import {
	MAX_TOKENS,
	createToken,
	listTokens,
	revokeToken
} from '#lib/server/repositories/api-tokens.js';
import {
	MAX_WEBHOOKS,
	WEBHOOK_EVENTS,
	createWebhook,
	deleteWebhook,
	listWebhooks,
	pingWebhook,
	setWebhookActive
} from '#lib/server/repositories/webhooks.js';
import { targetProblem } from '#lib/server/webhook-target.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUser(locals);
	const [tokens, webhooks] = await Promise.all([listTokens(user.id), listWebhooks(user.id)]);
	return {
		tokens,
		webhooks,
		events: WEBHOOK_EVENTS,
		limit: API_LIMIT,
		maxTokens: MAX_TOKENS,
		maxWebhooks: MAX_WEBHOOKS,
		origin: url.origin
	};
};

const idOf = (data: FormData) => {
	const r = z.uuid().safeParse(data.get('id'));
	return r.success ? r.data : null;
};

export const actions: Actions = {
	createToken: async ({ request, locals }) => {
		const user = requireUser(locals);
		const raw = (await request.formData()).get('name');
		const name = typeof raw === 'string' ? raw.trim().slice(0, 60) : '';
		if (!name)
			return fail(400, { tokenError: 'Give the token a name, like “Shortcuts on my phone”' });
		const token = await createToken(user.id, name);
		if (!token) return fail(400, { tokenError: `You can have up to ${MAX_TOKENS} tokens.` });
		return { token, tokenName: name };
	},

	revokeToken: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = idOf(await request.formData());
		if (!id || !(await revokeToken(user.id, id)))
			return fail(404, { tokenError: 'Token not found' });
		return { revoked: true };
	},

	addWebhook: async ({ request, locals }) => {
		const user = requireUser(locals);
		const data = await request.formData();
		const raw = data.get('url');
		const url = typeof raw === 'string' ? raw.trim() : '';
		const events = data
			.getAll('events')
			.filter((e): e is (typeof WEBHOOK_EVENTS)[number] =>
				(WEBHOOK_EVENTS as readonly unknown[]).includes(e)
			);
		if (!events.length) return fail(400, { hookError: 'Pick at least one event', url });
		if (url.length > 500) return fail(400, { hookError: 'That URL is too long', url });
		const problem = await targetProblem(url);
		if (problem) return fail(400, { hookError: problem, url });
		const made = await createWebhook(user.id, url, events);
		if (!made) return fail(400, { hookError: `You can have up to ${MAX_WEBHOOKS} webhooks.`, url });
		return { secret: made.secret, hookUrl: url };
	},

	deleteWebhook: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = idOf(await request.formData());
		if (!id || !(await deleteWebhook(user.id, id)))
			return fail(404, { hookError: 'Webhook not found' });
		return { hookDeleted: true };
	},

	toggleWebhook: async ({ request, locals }) => {
		const user = requireUser(locals);
		const data = await request.formData();
		const id = idOf(data);
		const active = data.get('active') === '1';
		if (!id || !(await setWebhookActive(user.id, id, active)))
			return fail(404, { hookError: 'Webhook not found' });
		return { toggled: true };
	},

	pingWebhook: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = idOf(await request.formData());
		if (!id || !(await pingWebhook(user.id, id)))
			return fail(404, { hookError: 'Webhook not found' });
		return { pinged: true };
	}
};
