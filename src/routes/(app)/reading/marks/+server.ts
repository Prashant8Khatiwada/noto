import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { docKey, markSchema } from '#lib/marks.js';
import { requireUser } from '#lib/server/guard.js';
import { dropMark, marksOn, saveMark } from '#lib/server/repositories/marks.js';
import type { RequestHandler } from './$types';

const bodyOf = (request: Request): Promise<unknown> => request.json().catch(() => null);

// GET /reading/marks?doc=note:<id>: what's marked in a text, and how long it was read
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const doc = docKey.safeParse(url.searchParams.get('doc'));
	if (!doc.success) error(400, 'Which text?');
	return json(await marksOn(user.id, doc.data));
};
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const mark = markSchema.safeParse(await bodyOf(request));
	if (!mark.success) error(400, 'Invalid input');
	if (!(await saveMark(user.id, mark.data))) error(409, 'There are too many marks in this text');
	return json({});
};
export const DELETE: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const mark = z.object({ id: z.uuid() }).safeParse(await bodyOf(request));
	if (!mark.success) error(400, 'Invalid input');
	await dropMark(user.id, mark.data.id);
	return json({});
};
