import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// For people without an account; with one, /tour shows you around the app itself
export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/today?tour');
};
