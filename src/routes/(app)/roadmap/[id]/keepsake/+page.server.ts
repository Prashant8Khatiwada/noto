import { redirect } from '@sveltejs/kit';
import { keepsakeOf } from '#lib/server/repositories/keepsake.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { idOf } from '#lib/server/walk-actions.js';
import type { PageServerLoad } from './$types';

// A finished road as a picture; one that isn't finished (any more) is still to be walked
export const load: PageServerLoad = async ({ parent, params, cookies }) => {
	const { user } = await parent();
	const road = await keepsakeOf(user.id, idOf(params), userTimeZone(cookies));
	if (!road) redirect(303, `/roadmap/${params.id}`);
	return {
		title: road.title,
		when: road.when,
		photos: road.stops.some((s) => s.file)
	};
};
