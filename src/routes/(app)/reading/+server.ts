import { json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { readingList } from '#lib/server/repositories/reading.js';
import { readingSoFar } from '#lib/server/repositories/marks.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

// GET /reading: notes to read; ?all=1&q=…: every note, to put one on a step
export const GET: RequestHandler = async ({ locals, url, cookies }) => {
	const user = requireUser(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
	const only = url.searchParams.has('all') ? undefined : ('reading' as const);
	const notes = await readingList(user.id, { q, only });
	if (!only) return json({ notes });
	const far = await readingSoFar(
		user.id,
		notes.map((n) => n.id),
		userToday(cookies)
	);
	return json({ week: far.week, notes: notes.map((n) => ({ ...n, ...far.of(n.id) })) });
};
