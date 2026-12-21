import { error } from '@sveltejs/kit';
import { getThreadBySlug } from '#lib/server/repositories/thread.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const thread = await getThreadBySlug(user.id, params.slug);
	if (!thread) error(404, 'Thread not found');
	return { thread };
};
