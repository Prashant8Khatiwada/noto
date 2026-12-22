import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { AI_PROVIDERS } from '#lib/ai/providers.js';
import { listModels } from '#lib/server/ai/client.js';
import { AiError } from '#lib/server/ai/client.js';
import { encryptionReady } from '#lib/server/crypto.js';
import {
	aiConfig,
	aiStatus,
	removeAiSetting,
	saveAiSetting
} from '#lib/server/repositories/ai-settings.js';
import type { Actions, PageServerLoad } from './$types';

const aiSchema = z.object({
	provider: z.enum(AI_PROVIDERS, 'Pick a provider'),
	model: z
		.string()
		.trim()
		.min(1, 'Pick a model')
		.max(100)
		.regex(/^[\w.:/-]+$/, 'That doesn’t look like a model name'),
	key: z
		.string()
		.trim()
		.max(400)
		.refine(
			(k) => k === '' || (k.length >= 10 && !/\s/.test(k)),
			'That doesn’t look like an API key'
		)
		.transform((k) => k || undefined)
});

function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	return { ai: await aiStatus(user.id), encryptionReady: encryptionReady() };
};

export const actions = {
	saveAi: async ({ request, locals }) => {
		const user = requireUser(locals);
		if (!encryptionReady()) return fail(500, { ai: 'Encryption is not set up on the server.' });
		const parsed = aiSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { ai: parsed.error.issues[0].message });
		const saved = await saveAiSetting(user.id, parsed.data);
		if (!saved) return fail(400, { ai: 'Paste an API key for this provider.' });
		return { aiSaved: true };
	},

	// Checks a pasted key, or the saved one, and lists the models it can use
	testAi: async ({ request, locals }) => {
		const user = requireUser(locals);
		const fd = Object.fromEntries(await request.formData());
		const parsed = aiSchema.partial({ model: true }).safeParse(fd);
		if (!parsed.success) return fail(400, { ai: parsed.error.issues[0].message });
		let key = parsed.data.key;
		if (!key) {
			const saved = await aiConfig(user.id);
			if (!saved || saved.provider !== parsed.data.provider) {
				return fail(400, { ai: 'Paste an API key to check.' });
			}
			key = saved.key;
		}
		try {
			const models = await listModels({ provider: parsed.data.provider, key });
			const model = parsed.data.model;
			return {
				aiTest: {
					models,
					modelFound: !model || models.length === 0 || models.includes(model)
				}
			};
		} catch (e) {
			if (e instanceof AiError) return fail(400, { ai: e.message });
			throw e;
		}
	},

	removeAi: async ({ request, locals }) => {
		const user = requireUser(locals);
		const fd = await request.formData();
		if (fd.get('confirm') !== '1') return fail(400, { ai: 'Confirm to remove the key.' });
		await removeAiSetting(user.id);
		return { aiRemoved: true };
	}
} satisfies Actions;
