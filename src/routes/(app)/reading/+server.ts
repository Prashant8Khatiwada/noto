import { json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { readingList } from '#lib/server/repositories/reading.js';
import type { RequestHandler } from './$types';

// GET /reading: notes to read; ?all=1&q=…: every note, to put one on a step
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
	const only = url.searchParams.has('all') ? undefined : ('reading' as const);
	return json({ notes: await readingList(user.id, { q, only }) });
};
