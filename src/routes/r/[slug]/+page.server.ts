import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { forReaders, REPORT_REASONS } from '#lib/published.js';
import { requireUser } from '#lib/server/guard.js';
import { DAY, hit } from '#lib/server/rate-limit.js';
import { reportRoad } from '#lib/server/repositories/explore.js';
import { publicRoad, readerOf } from '#lib/server/repositories/published.js';
import { todayIn } from '#lib/utils/day.js';
import type { Actions, PageServerLoad } from './$types';

// A published roadmap: for everyone, and found by search engines
export const load: PageServerLoad = async ({ params, setHeaders, locals }) => {
	const road = await publicRoad(params.slug);
	if (!road) error(404, 'This roadmap is not public');
	// checked each time, so unpublishing works at once
	setHeaders({ 'cache-control': 'private, no-cache' });
	const reader = locals.user
		? await readerOf(params.slug, locals.user.id)
		: { project: null, copy: null };
	return {
		...road,
		page: forReaders(road.page),
		...reader,
		slug: params.slug,
		signedIn: !!locals.user,
		today: todayIn('UTC')
	};
};

const reportSchema = z.object({ reason: z.enum(REPORT_REASONS, 'Choose what’s wrong with it') });

export const actions = {
	report: async ({ params, locals, request }) => {
		const user = requireUser(locals);
		const parsed = reportSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { reportError: parsed.error.issues[0].message });
		if (!(await hit(`road-report:${user.id}`, 10, DAY)).ok)
			return fail(429, { reportError: 'That’s enough for today. Thank you.' });
		if (!(await reportRoad(user.id, params.slug, parsed.data.reason)))
			return fail(404, { reportError: 'This roadmap is not public any more' });
		return { reported: true };
	}
} satisfies Actions;
