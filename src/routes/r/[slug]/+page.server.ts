import { error } from '@sveltejs/kit';
import { publicRoad, readerOf } from '#lib/server/repositories/published.js';
import { todayIn } from '#lib/utils/day.js';
import type { PageServerLoad } from './$types';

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
		...reader,
		slug: params.slug,
		signedIn: !!locals.user,
		today: todayIn('UTC')
	};
};
