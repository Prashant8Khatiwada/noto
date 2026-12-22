import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { commentAction, deleteCommentAction } from '#lib/server/comment-actions.js';
import { db } from '#lib/server/db/client.js';
import { requireUser } from '#lib/server/guard.js';
import {
	accessTo,
	listComments,
	readOnlyProject,
	removeMember
} from '#lib/server/repositories/sharing.js';
import type { Actions, PageServerLoad } from './$types';

async function requireAccess(userId: string, id: string) {
	if (!z.uuid().safeParse(id).success) error(404, 'Project not found');
	const access = await accessTo(userId, id);
	if (!access) error(404, 'Project not found');
	return access;
}

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const access = await requireAccess(user.id, params.id);
	if (access.role === 'OWNER') {
		const { slug } = await db.thread.findUniqueOrThrow({
			where: { id: params.id },
			select: { slug: true }
		});
		redirect(303, `/projects/${slug}`);
	}
	const [view, comments] = await Promise.all([readOnlyProject(params.id), listComments(params.id)]);
	return { ...view, comments, role: access.role, memberId: access.memberId };
};

export const actions = {
	comment: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		await requireAccess(user.id, params.id);
		return commentAction(user.id, params.id, await request.formData());
	},
	deleteComment: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		await requireAccess(user.id, params.id);
		return deleteCommentAction(user.id, await request.formData());
	},
	leave: async ({ locals, params }) => {
		const user = requireUser(locals);
		const access = await requireAccess(user.id, params.id);
		if (!access.memberId || !(await removeMember(user.id, access.memberId)))
			return fail(400, { leaveError: 'Could not leave' });
		redirect(303, '/shared');
	}
} satisfies Actions;
