import { error, json } from '@sveltejs/kit';
import { paceOf, paceSchema } from '#lib/pace.js';
import { requireUser } from '#lib/server/guard.js';
import { forgetPace, learnPace } from '#lib/server/repositories/pace.js';
import type { RequestHandler } from './$types';

// POST /reading/pace: so many words were read in so many seconds
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const read = paceSchema.safeParse(await request.json().catch(() => null));
	if (!read.success) error(400, 'Invalid input');
	return json(await learnPace(user.id, read.data));
};
// DELETE: from the beginning
export const DELETE: RequestHandler = async ({ locals }) => {
	await forgetPace(requireUser(locals).id);
	return json(paceOf());
};
