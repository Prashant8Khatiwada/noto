import { error } from '@sveltejs/kit';
import { readOnlyProject, threadIdForToken } from '#lib/server/repositories/sharing.js';
import type { PageServerLoad } from './$types';

// A project shared by link: readable by anyone with the address, not indexed
export const load: PageServerLoad = async ({ params, setHeaders, locals }) => {
	const threadId = await threadIdForToken(params.token);
	if (!threadId) error(404, 'This link is not shared any more');
	setHeaders({
		'x-robots-tag': 'noindex, nofollow',
		'referrer-policy': 'no-referrer',
		'cache-control': 'private, no-cache'
	});
	return { ...(await readOnlyProject(threadId)), token: params.token, signedIn: !!locals.user };
};
