import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { noteText } from '#lib/server/repositories/reading.js';
import type { RequestHandler } from './$types';

// GET /reading/<id>: all of one note, for the reader
export const GET: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	const id = z.uuid().safeParse(params.id).data;
	const note = id && (await noteText(user.id, id));
	if (!note) error(404, 'That note is gone');
	return json(note);
};
