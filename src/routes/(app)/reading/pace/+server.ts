import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { docKey } from '#lib/marks.js';
import { paceOf, paceSchema } from '#lib/pace.js';
import { requireUser } from '#lib/server/guard.js';
import { beginText, forgetPace } from '#lib/server/repositories/pace.js';
import type { RequestHandler } from './$types';

// POST /reading/pace: so many words of a text were read in so many seconds
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const got: unknown = await request.json().catch(() => null);
	const read = paceSchema.safeParse(got);
	const doc = z.object({ doc: docKey }).safeParse(got);
	if (!read.success || !doc.success) error(400, 'Invalid input');
	await beginText(user.id, doc.data.doc, read.data);
	return json({});
};
// DELETE: from the beginning
export const DELETE: RequestHandler = async ({ locals }) => {
	await forgetPace(requireUser(locals).id);
	return json(paceOf());
};
