import { fail, redirect } from '@sveltejs/kit';
import { saveConversationSchema } from '#lib/conversations.js';
import { requireUser } from '#lib/server/guard.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import { saveConversation } from '#lib/server/repositories/conversations.js';
import { userToday } from '#lib/server/user-day.js';
import type { Actions } from './$types';

function json(value: FormDataEntryValue | null): unknown {
	try {
		return typeof value === 'string' ? JSON.parse(value) : null;
	} catch {
		return null;
	}
}

export const actions = {
	save: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = saveConversationSchema.safeParse(json((await request.formData()).get('data')));
		if (!parsed.success) return fail(400, { saveError: parsed.error.issues[0].message });
		const limit = await hit(`conversation:${user.id}`, 60, HOUR);
		if (!limit.ok)
			return fail(429, { saveError: `Too many saves. ${waitMessage(limit.retryAfter)}` });

		const saved = await saveConversation(user.id, parsed.data, userToday(cookies));
		if (!saved.ok) return fail(400, { saveError: saved.error });
		// a plan: show it as a road; a few lines: on the timeline
		const stops = parsed.data.draft.lines.filter((l) => l.type === 'TODO').length;
		if (saved.slug) redirect(303, `/projects/${saved.slug}${stops >= 3 ? '?view=roadmap' : ''}`);
		// not in a project: go where the lines can be seen
		redirect(
			303,
			parsed.data.draft.lines.some((l) => l.type !== 'NOTE') ? '/open-loops' : '/knowledge'
		);
	}
} satisfies Actions;
