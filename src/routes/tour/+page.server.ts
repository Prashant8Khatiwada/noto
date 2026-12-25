import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The tour for people without an account; the others get it beside the menu
export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/guide');
};
