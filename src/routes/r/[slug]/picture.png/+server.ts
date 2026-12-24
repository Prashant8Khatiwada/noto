import { createHash } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { publicRoad } from '#lib/server/repositories/published.js';
import type { RequestHandler } from './$types';

// the last few, so a link that's going round isn't drawn again for everyone
const drawn = new Map<string, Uint8Array<ArrayBuffer>>();

// GET /r/:slug/picture.png: what apps show for a link to a published roadmap
export const GET: RequestHandler = async ({ params, request }) => {
	const road = await publicRoad(params.slug);
	if (!road) error(404, 'This roadmap is not public');
	// big (letters and all), so only loaded once someone asks
	const [{ drawRoad }, { toPng }] = await Promise.all([
		import('#lib/server/picture/draw.js'),
		import('#lib/server/picture/png.js')
	]);
	const svg = drawRoad(road.page);
	const etag = `"${createHash('sha256').update(svg).digest('base64url').slice(0, 24)}"`;
	const headers = { etag, 'cache-control': 'private, no-cache' };
	if (request.headers.get('if-none-match') === etag)
		return new Response(null, { status: 304, headers });
	let png = drawn.get(etag);
	if (!png) {
		png = await toPng(svg);
		if (drawn.size >= 40) drawn.delete(drawn.keys().next().value!);
		drawn.set(etag, png);
	}
	return new Response(png, {
		headers: { ...headers, 'content-type': 'image/png', 'x-content-type-options': 'nosniff' }
	});
};
