import { json } from '@sveltejs/kit';
import { pageOf } from '#lib/server/frame-check.js';
import { hit, MINUTE } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

// GET /frame/page?url=…: a page of a site that can't be framed, for its text to be read in
// the reader. Only with an account, so that it's nobody's way around anything.
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user) return json({ page: null }, { status: 401 });
	const at = url.searchParams.get('url') ?? '';
	if (at.length > 2000 || !/^https?:\/\//i.test(at) || !URL.canParse(at))
		return json({ page: null });
	if (!(await hit(`page:${locals.user.id}`, 60, 10 * MINUTE)).ok)
		return json({ page: null }, { status: 429 });
	return json({ page: await pageOf(at, url.origin) }, { headers: { 'cache-control': 'no-store' } });
};
