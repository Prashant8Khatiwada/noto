import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { getAttachment } from '#lib/server/repositories/attachments.js';
import { attachmentById, fileVisibleToMember } from '#lib/server/repositories/sharing.js';
import { fileResponse } from '#lib/server/serve-file.js';
import type { RequestHandler } from './$types';

// GET /files/:id: the owner, or someone a project linking to it is shared with
export const GET: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	if (!z.uuid().safeParse(params.id).success) error(404, 'Not found');
	const file =
		(await getAttachment(user.id, params.id)) ??
		((await fileVisibleToMember(user.id, params.id)) ? await attachmentById(params.id) : null);
	const res = file && fileResponse(file, 'private, max-age=31536000, immutable');
	if (!res) error(404, 'Not found');
	return res;
};
