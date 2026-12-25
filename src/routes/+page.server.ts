import { redirect } from '@sveltejs/kit';
import { todayIn } from '#lib/utils/day.js';
import type { PageServerLoad } from './$types';

// The front page is for people who don't know Sketchroad yet; the others go on where they were
export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/today');
	return { today: todayIn('UTC') };
};
