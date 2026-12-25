import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { AI_PROVIDERS } from '#lib/ai/providers.js';
import { LOCAL_APP } from '#lib/connections.js';
import { listConnections } from '#lib/server/auth/oauth.js';
import { listModels } from '#lib/server/ai/client.js';
import { AiError } from '#lib/server/ai/client.js';
import { encryptionReady } from '#lib/server/crypto.js';
import {
	aiConfig,
	aiStatus,
	removeAiSetting,
	saveAiSetting
} from '#lib/server/repositories/ai-settings.js';
import { parseCapture, tagsOf, type ParsedItem } from '#lib/capture/parse.js';
import { captureItems, missingProject } from '#lib/server/repositories/items.js';
import { readText } from '#lib/utils/read-text.js';
import { userTimeZone, userToday } from '#lib/server/user-day.js';
import { buildDigest, renderDigest } from '#lib/server/digest.js';
import { emailReady, sendEmail } from '#lib/server/mailer.js';
import { reminderSettings, saveReminderSettings } from '#lib/server/repositories/reminders.js';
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

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	// settings open on the account; the other topics are named
	if (!['ai', 'reminders', 'data'].includes(url.searchParams.get('section') ?? ''))
		redirect(303, '/account');
	const [ai, reminders, connections] = await Promise.all([
		aiStatus(user.id),
		reminderSettings(user.id),
		listConnections(user.id)
	]);
	return {
		ai,
		encryptionReady: encryptionReady(),
		reminders,
		emailReady: emailReady(),
		connected: [...new Set(connections.map((c) => (c.app === LOCAL_APP ? c.client.name : c.app)))]
	};
};

const validZone = (tz: string) => {
	try {
		new Intl.DateTimeFormat('en', { timeZone: tz });
		return true;
	} catch {
		return false;
	}
};
const remindersSchema = z.object({
	emailDigest: z
		.literal('on')
		.optional()
		.transform((v) => v === 'on'),
	digestHour: z.coerce.number().int().min(0).max(23),
	weekEmail: z
		.literal('on')
		.optional()
		.transform((v) => v === 'on'),
	weekDay: z.coerce.number().int().min(0).max(6).default(0)
});

const MAX_FILES = 20;
const MAX_BYTES = 1_000_000;

export const actions = {
	saveReminders: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = remindersSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { remindersError: 'Pick an hour and a day.' });
		const tz = userTimeZone(cookies);
		await saveReminderSettings(user.id, { ...parsed.data, timeZone: validZone(tz) ? tz : 'UTC' });
		return { remindersSaved: true };
	},

	// sends today's digest to yourself now, to see what it looks like
	sendDigest: async ({ locals, cookies }) => {
		const user = requireUser(locals);
		const digest = await buildDigest(user.id, userToday(cookies));
		const sent = await sendEmail({ to: user.email, ...renderDigest(digest, user.name ?? null) });
		if (!sent.ok) return fail(400, { remindersError: sent.error });
		return { digestSent: true };
	},

	// Imports .md / .txt files: each file as one note, or each line as its own item
	importNotes: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const fd = await request.formData();
		const files = fd.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
		const mode = fd.get('mode') === 'lines' ? 'lines' : 'notes';
		const rawThread = fd.get('threadId');
		const threadId = z.uuid().safeParse(rawThread).success ? (rawThread as string) : undefined;
		if (!files.length) return fail(400, { importError: 'Choose one or more files.' });
		if (files.length > MAX_FILES)
			return fail(400, { importError: `Up to ${MAX_FILES} files at a time.` });
		const tooBig = files.find((f) => f.size > MAX_BYTES);
		if (tooBig) return fail(400, { importError: `${tooBig.name} is larger than 1 MB.` });
		const wrong = files.find((f) => !/\.(md|markdown|txt)$/i.test(f.name));
		if (wrong) return fail(400, { importError: `${wrong.name} isn't a .md or .txt file.` });

		const today = userToday(cookies);
		// read and checked as a whole first, so a problem in one file doesn't leave half of them in
		const all: ParsedItem[] = [];
		for (const file of files) {
			const text = readText(new Uint8Array(await file.arrayBuffer()));
			if (text === null)
				return fail(400, { importError: `${file.name} isn’t a text file Sketchroad can read.` });
			if (!text) continue;
			if (mode === 'lines') {
				const items = parseCapture(text, today);
				const missing = await missingProject(user.id, items);
				if (missing)
					return fail(400, {
						importError: `${file.name}: No project called #${missing}. Nothing was imported.`
					});
				all.push(...items);
				continue;
			}
			// one note per file, titled with the file name unless it starts with a heading
			const title = file.name.replace(/\.(md|markdown|txt)$/i, '');
			const body = /^#{1,3}\s/.test(text) ? text : `# ${title}\n${text}`;
			all.push({
				type: 'NOTE',
				body,
				project: null,
				day: undefined,
				steps: [],
				tags: tagsOf(body)
			});
		}
		let count = 0;
		for (let i = 0; i < all.length; i += 100) {
			const result = await captureItems(user.id, all.slice(i, i + 100), today, threadId);
			if (!result.ok) return fail(400, { importError: result.error });
			count += result.count;
		}
		return { imported: count };
	},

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
