import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { ALLOWED_TYPES, getAttachment } from '#lib/server/repositories/attachments.js';
import type { RequestHandler } from './$types';

// GET /files/:id: only the owner can see a file
export const GET: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	if (!z.uuid().safeParse(params.id).success) error(404, 'Not found');
	const file = await getAttachment(user.id, params.id);
	if (!file || !ALLOWED_TYPES[file.mime]) error(404, 'Not found');
	const inline = file.mime.startsWith('image/') || file.mime === 'application/pdf';
	return new Response(new Uint8Array(file.data), {
		headers: {
			'content-type': file.mime,
			'content-disposition': `${inline ? 'inline' : 'attachment'}; filename="${file.name}"`,
			'x-content-type-options': 'nosniff',
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
			'cache-control': 'private, max-age=31536000, immutable'
		}
	});
};
