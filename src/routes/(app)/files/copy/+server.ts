import { json } from '@sveltejs/kit';
import { pictureOf } from '#lib/server/frame-check.js';
import { requireUser } from '#lib/server/guard.js';
import { saveAttachment } from '#lib/server/repositories/attachments.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

// POST /files/copy { url }: copies a picture of a page that was pasted into one's own files
export const POST: RequestHandler = async ({ locals, request, url }) => {
	const user = requireUser(locals);
	const body = (await request.json().catch(() => null)) as { url?: unknown } | null;
	const at = body?.url;
	if (typeof at !== 'string' || at.length > 4000 || !/^https?:\/\//i.test(at) || !URL.canParse(at))
		return json({ message: 'That is no address of a picture.' }, { status: 400 });
	// a page of docs can have many
	const limit = await hit(`picture:${user.id}`, 300, HOUR);
	if (!limit.ok)
		return json(
			{ message: `Too many pictures. ${waitMessage(limit.retryAfter)}` },
			{ status: 429 }
		);
	const file = await pictureOf(at, url.origin);
	if (!file) return json({}, { status: 422 });
	const saved = await saveAttachment(user.id, file);
	// its type and size are fine by now: what's left is no space
	if (!saved.ok) return json({ message: saved.error }, { status: 413 });
	return json({ url: `/files/${saved.id}` });
};
