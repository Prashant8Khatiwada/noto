import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { stepsFor } from '#lib/server/repositories/reading.js';
import type { RequestHandler } from './$types';

const NONE = '00000000-0000-0000-0000-000000000000';
// GET /reading/steps?note=<id>: the steps a note can go on, and those it's on
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const note = z.uuid().safeParse(url.searchParams.get('note')).data;
	return json(await stepsFor(user.id, note ?? NONE));
};
