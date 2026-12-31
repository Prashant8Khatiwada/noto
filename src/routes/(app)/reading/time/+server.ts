import { error, json } from '@sveltejs/kit';
import { timeSchema } from '#lib/marks.js';
import { requireUser } from '#lib/server/guard.js';
import { addTime } from '#lib/server/repositories/marks.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

// POST /reading/time: some more seconds were read
export const POST: RequestHandler = async ({ locals, request, cookies }) => {
	const user = requireUser(locals);
	const time = timeSchema.safeParse(await request.json().catch(() => null));
	if (!time.success) error(400, 'Invalid input');
	await addTime(user.id, time.data, userToday(cookies));
	return json({});
};
