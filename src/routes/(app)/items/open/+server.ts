import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { openInThread } from '#lib/server/repositories/items.js';
import type { RequestHandler } from './$types';

// GET /items/open?threadId=… -> the project's open to-dos and questions,
// for the decision dialog's "this settles…" checkboxes
export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) error(401, 'Log in first');
	const threadId = z.uuid().safeParse(url.searchParams.get('threadId'));
	if (!threadId.success) return json([]);
	// only the user's own items come back, whatever id is asked for
	return json(await openInThread(locals.user.id, threadId.data));
};
