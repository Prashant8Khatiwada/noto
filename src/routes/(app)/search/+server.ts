import { json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { quickSearch } from '#lib/server/repositories/search.js';
import type { RequestHandler } from './$types';

// GET /search?q=…: matches for the search box (⌘K), as you type
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
	return json({ hits: q.length < 2 ? [] : await quickSearch(user.id, q) });
};
