import { json } from '@sveltejs/kit';
import { canFrame } from '#lib/server/frame-check.js';
import { hit, MINUTE, perIp } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

// GET /frame?url=…: can this page be read inside the reader? Published roadmaps are read
// without an account, so this is too.
export const GET: RequestHandler = async ({ url, getClientAddress }) => {
	const at = url.searchParams.get('url') ?? '';
	if (at.length > 2000 || !/^https?:\/\//i.test(at) || !URL.canParse(at))
		return json({ ok: false });
	if (!(await hit(`frame:${getClientAddress()}`, perIp(120), 10 * MINUTE)).ok)
		return json({ ok: false }, { status: 429 });
	return json({ ok: await canFrame(at, url.origin) });
};
