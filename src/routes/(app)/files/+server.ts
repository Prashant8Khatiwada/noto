import { error, json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { saveAttachment } from '#lib/server/repositories/attachments.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

// POST /files (multipart, field "file"): stores one file, returns its address
export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const limit = await hit(`upload:${user.id}`, 60, HOUR);
	if (!limit.ok)
		return json({ message: `Too many uploads. ${waitMessage(limit.retryAfter)}` }, { status: 429 });
	const fd = await request.formData().catch(() => null);
	const file = fd?.get('file');
	if (!(file instanceof File) || !file.size) error(400, 'Choose a file');
	const saved = await saveAttachment(user.id, file);
	if (!saved.ok) return json({ message: saved.error }, { status: 400 });
	return json({ ...saved, url: `/files/${saved.id}` });
};
