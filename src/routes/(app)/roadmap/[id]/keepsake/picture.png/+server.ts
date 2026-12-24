import { createHash } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { getAttachment } from '#lib/server/repositories/attachments.js';
import { keepsakeOf } from '#lib/server/repositories/keepsake.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { idOf } from '#lib/server/walk-actions.js';
import type { RequestHandler } from './$types';

// GET …/keepsake/picture.png?days=0&photos=0: a finished road to keep. Only its owner's.
export const GET: RequestHandler = async ({ params, locals, url, cookies, request }) => {
	const user = requireUser(locals);
	const road = await keepsakeOf(user.id, idOf(params), userTimeZone(cookies));
	if (!road) error(404, 'There is no picture of this road yet');
	const days = url.searchParams.get('days') !== '0';
	const photos = url.searchParams.get('photos') !== '0';
	const plan = {
		...road,
		when: days ? road.when : '',
		stops: road.stops.map((s) => ({
			...s,
			day: days ? s.day : '',
			file: photos ? s.file : null
		}))
	};
	const etag = `"${createHash('sha256').update(JSON.stringify(plan)).digest('base64url').slice(0, 24)}"`;
	const headers = { etag, 'cache-control': 'private, no-cache' };
	if (request.headers.get('if-none-match') === etag)
		return new Response(null, { status: 304, headers });

	// big (letters and all), so only loaded once someone asks
	const [{ drawKeepsake }, { toPng }, { smallPhoto }] = await Promise.all([
		import('#lib/server/picture/keepsake.js'),
		import('#lib/server/picture/png.js'),
		import('#lib/server/picture/photo.js')
	]);
	const stops = [];
	for (const { file, ...s } of plan.stops) {
		const found = file && (await getAttachment(user.id, file));
		stops.push({ ...s, photo: found ? await smallPhoto(found.data, found.mime) : null });
	}
	const png = await toPng(drawKeepsake({ ...plan, stops }), 1.5);
	return new Response(png, {
		headers: { ...headers, 'content-type': 'image/png', 'x-content-type-options': 'nosniff' }
	});
};
