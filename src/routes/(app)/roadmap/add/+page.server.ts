import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { forReaders, readTicks } from '#lib/published.js';
import { requireUser } from '#lib/server/guard.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import { copyRoad, publicRoad, readerOf } from '#lib/server/repositories/published.js';
import { jsonField } from '#lib/utils/json.js';
import type { Actions, PageServerLoad } from './$types';

// Making a published roadmap one's own: /roadmap/add?from=<its address>
const from = (url: URL) => url.searchParams.get('from') ?? '';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const slug = from(url);
	const road = slug ? await publicRoad(slug) : null;
	if (!road) error(404, 'This roadmap is not public');
	const { copy } = await readerOf(slug, user.id);
	return { slug, copy, page: forReaders(road.page) };
};

const addSchema = z.object({
	title: z.string().trim().min(1, 'Give the roadmap a name').max(120, 'The name is too long'),
	threadId: z.union([z.literal(''), z.uuid()])
});

export const actions = {
	default: async ({ request, locals, url }) => {
		const user = requireUser(locals);
		const form = await request.formData();
		const parsed = addSchema.safeParse(Object.fromEntries(form));
		if (!parsed.success) return fail(400, { addError: parsed.error.issues[0].message });
		const limit = await hit(`road-copy:${user.id}`, 30, HOUR);
		if (!limit.ok)
			return fail(429, { addError: `That’s a lot of roadmaps. ${waitMessage(limit.retryAfter)}` });
		const result = await copyRoad(user.id, from(url), {
			...parsed.data,
			ticked: readTicks(jsonField(form.get('ticked')))
		});
		if ('error' in result) return fail(400, { addError: result.error });
		redirect(303, `/roadmap/${result.id}`);
	}
} satisfies Actions;
