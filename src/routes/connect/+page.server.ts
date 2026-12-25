import { redirect } from '@sveltejs/kit';
import { mcpAddress } from '#lib/server/auth/oauth.js';
import type { PageServerLoad } from './$types';

/** How to connect ChatGPT or Claude, for those who aren't signed in. */
export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, '/connections');
	return { address: mcpAddress(url) };
};
