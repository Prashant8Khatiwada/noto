import { error, redirect } from '@sveltejs/kit';
import { tourOf } from '#lib/tour.js';
import { todayIn } from '#lib/utils/day.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const tour = tourOf(params.use);
	if (!tour) error(404, 'There’s no such page in the tour');
	if (locals.user) redirect(303, `/guide/${tour.id}`);
	return { tour, today: todayIn('UTC') };
};
