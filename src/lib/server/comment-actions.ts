import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { addComment, deleteComment } from '#lib/server/repositories/sharing.js';
import { hit, MINUTE } from '#lib/server/rate-limit.js';

const bodySchema = z
	.string()
	.trim()
	.min(1, 'Write something first')
	.max(2000, 'Keep it under 2000 characters');

/** Shared by the owner's project page and the members' view. */
export async function commentAction(userId: string, threadId: string, fd: FormData) {
	const body = bodySchema.safeParse(fd.get('body'));
	if (!body.success) return fail(400, { commentError: body.error.issues[0].message });
	if (!(await hit(`comment:${userId}`, 30, 10 * MINUTE)).ok)
		return fail(429, { commentError: 'Too many comments. Wait a few minutes.' });
	if (!(await addComment(userId, threadId, body.data)))
		return fail(403, { commentError: "You can't comment on this project" });
	return { commented: true };
}

export async function deleteCommentAction(userId: string, fd: FormData) {
	const id = z.uuid().safeParse(fd.get('id'));
	if (!id.success || !(await deleteComment(userId, id.data)))
		return fail(404, { commentError: 'Comment not found' });
}
