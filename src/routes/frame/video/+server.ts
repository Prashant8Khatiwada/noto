import { json } from '@sveltejs/kit';
import { hit, MINUTE, perIp } from '#lib/server/rate-limit.js';
import { aboutVideo } from '#lib/server/video-about.js';
import type { RequestHandler } from './$types';

// GET /frame/video?url=…: the title and picture of a video, for its card. Published roadmaps
// are read without an account, so this is too.
export const GET: RequestHandler = async ({ url, getClientAddress }) => {
	const at = url.searchParams.get('url') ?? '';
	if (at.length > 2000) return json({ about: null });
	if (!(await hit(`video:${getClientAddress()}`, perIp(200), 10 * MINUTE)).ok)
		return json({ about: null }, { status: 429 });
	return json({ about: await aboutVideo(at) });
};
