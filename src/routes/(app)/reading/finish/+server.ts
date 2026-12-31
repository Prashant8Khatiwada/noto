import { error, json } from '@sveltejs/kit';
import { docKey, finishSchema } from '#lib/marks.js';
import { requireUser } from '#lib/server/guard.js';
import { beforeFinishing, finishReading } from '#lib/server/repositories/marks.js';
import type { RequestHandler } from './$types';

// GET /reading/finish?doc=…: the steps a text is for, to tick them with it
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const doc = docKey.safeParse(url.searchParams.get('doc'));
	if (!doc.success) error(400, 'Which text?');
	return json(await beforeFinishing(user.id, doc.data));
};
// POST: read to the end; the next time begins anew
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const got = finishSchema.safeParse(await request.json().catch(() => null));
	if (!got.success) error(400, 'Invalid input');
	return json(await finishReading(user.id, got.data));
};
