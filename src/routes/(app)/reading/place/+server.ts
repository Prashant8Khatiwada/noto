import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { docKey, placeSchema } from '#lib/marks.js';
import { requireUser } from '#lib/server/guard.js';
import { savePlace } from '#lib/server/repositories/marks.js';
import type { RequestHandler } from './$types';

const schema = z.object({ doc: docKey, place: placeSchema.nullable() });

// POST /reading/place: where someone stopped; null = at the beginning again
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const got = schema.safeParse(await request.json().catch(() => null));
	if (!got.success) error(400, 'Invalid input');
	await savePlace(user.id, got.data.doc, got.data.place);
	return json({});
};
