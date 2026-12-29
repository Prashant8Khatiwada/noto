import { error, json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { contentsOf, getThreadBySlug } from '#lib/server/repositories/thread.js';
import type { RequestHandler } from './$types';

/** What there is to keep when it's deleted (DeleteProject). */
export const GET: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	const thread = await getThreadBySlug(user.id, params.slug);
	const contents = thread && (await contentsOf(user.id, thread.id));
	if (!contents) error(404, 'Project not found');
	return json(contents);
};
