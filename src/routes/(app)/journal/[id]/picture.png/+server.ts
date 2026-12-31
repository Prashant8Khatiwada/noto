import { createHash } from 'node:crypto';
import { error } from '@sveltejs/kit';
import { LOOKS, sayings, SHAPES, type Look, type Shape } from '#lib/journal.js';
import { requireUser } from '#lib/server/guard.js';
import { getAttachment } from '#lib/server/repositories/attachments.js';
import { journalPage } from '#lib/server/repositories/journal.js';
import { idOf } from '#lib/server/walk-actions.js';
import type { RequestHandler } from './$types';

const among = <T extends string>(all: Record<T, unknown>, v: string | null, or: T): T =>
	v !== null && Object.hasOwn(all, v) ? (v as T) : or;

// GET …/picture.png?shape=square&look=paper&say=quote&photo=1: a page of the journal to post.
// Only who wrote it can load it: what is shared is the file.
export const GET: RequestHandler = async ({ params, locals, url, request }) => {
	const user = requireUser(locals);
	const page = await journalPage(user.id, idOf(params));
	if (!page) error(404, 'That page is gone');
	const q = url.searchParams;
	const all = sayings(page.article);
	const said = all.find((s) => s.id === q.get('say')) ?? all[0];
	const file = q.get('photo') === '1' ? page.photoId : null;
	const plan = {
		shape: among<Shape>(SHAPES, q.get('shape'), 'square'),
		look: among<Look>(LOOKS, q.get('look'), 'paper'),
		text: said.text,
		quote: said.id === 'quote',
		road: page.road,
		stop: page.stop,
		place: page.place,
		places: page.places
	};
	const etag = `"${createHash('sha256')
		.update(JSON.stringify([plan, file]))
		.digest('base64url')
		.slice(0, 24)}"`;
	const headers = { etag, 'cache-control': 'private, no-cache' };
	if (request.headers.get('if-none-match') === etag)
		return new Response(null, { status: 304, headers });

	// big (letters and all), so only loaded once someone asks
	const [{ drawCard }, { toPng }, { smallPhoto }] = await Promise.all([
		import('#lib/server/picture/card.js'),
		import('#lib/server/picture/png.js'),
		import('#lib/server/picture/photo.js')
	]);
	const found = file && (await getAttachment(user.id, file));
	const photo = found ? await smallPhoto(found.data, found.mime, 800) : null;
	return new Response(await toPng(drawCard({ ...plan, photo })), {
		headers: { ...headers, 'content-type': 'image/png', 'x-content-type-options': 'nosniff' }
	});
};
