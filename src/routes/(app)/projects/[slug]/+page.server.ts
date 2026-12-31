import { error, fail, redirect } from '@sveltejs/kit';
import {
	deleteThread,
	finishNextStep,
	getThreadBySlug,
	reviveThread,
	threadProgress,
	setArchived,
	setPinned,
	updateNextStep,
	updateThread
} from '#lib/server/repositories/thread.js';
import { projectOpenItems, referenceNotes } from '#lib/server/repositories/items.js';
import { quizzesOn } from '#lib/server/repositories/quiz.js';
import { readingOn } from '#lib/server/repositories/reading.js';
import { pagesOn } from '#lib/server/repositories/journal.js';
import { company } from '#lib/server/repositories/walking.js';
import { publishedThreads } from '#lib/server/repositories/published.js';
import { projectRoad } from '#lib/server/repositories/roadmaps.js';
import { projectTimeline } from '#lib/server/repositories/timeline.js';
import { activeThreadDecisions } from '#lib/server/repositories/decisions.js';
import { namesStop } from '#lib/outline.js';
import { editThreadSchema, nextStepSchema } from '#lib/schemas/thread.js';
import { userTimeZone, userToday } from '#lib/server/user-day.js';
import { KEEP } from '#lib/activity.js';
import { z } from 'zod';
import {
	enableShareLink,
	inviteMember,
	listComments,
	removeMember,
	revokeShareLink,
	setMemberRole,
	shareStatus
} from '#lib/server/repositories/sharing.js';
import { commentAction, deleteCommentAction } from '#lib/server/comment-actions.js';
import { HOUR, hit } from '#lib/server/rate-limit.js';
import { enqueue } from '#lib/server/jobs.js';
import { emailReady } from '#lib/server/mailer.js';
import type { Actions, PageServerLoad } from './$types';

const role = z.enum(['VIEWER', 'COMMENTER']);
const inviteSchema = z.object({
	email: z.string().trim().toLowerCase().email('Enter their email').max(200),
	role
});
const roleSchema = z.object({ memberId: z.uuid(), role });

// Layout loads don't run for form actions, so every action checks auth itself
function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

async function requireThread(userId: string, slug: string) {
	const thread = await getThreadBySlug(userId, slug);
	if (!thread) error(404, 'Project not found');
	return thread;
}

export const load: PageServerLoad = async ({ parent, params, url, cookies }) => {
	const { user } = await parent();
	const thread = await requireThread(user.id, params.slug);
	// deleted as a project: only its roadmap is there
	if (thread.roadOnly) {
		const road = await projectRoad(user.id, thread.id);
		if (road) redirect(303, `/roadmap/${road.id}`);
	}
	// the story from the beginning by default; ?order=desc puts the newest first
	const order = url.searchParams.get('order') === 'desc' ? 'desc' : 'asc';
	const [timeline, open, decisions, sharing, comments, progress, reference, road, published] =
		await Promise.all([
			projectTimeline(user.id, thread, userTimeZone(cookies), order),
			projectOpenItems(user.id, thread.id),
			activeThreadDecisions(user.id, thread.id),
			shareStatus(user.id, thread.id),
			listComments(thread.id),
			threadProgress(thread.id),
			referenceNotes(user.id, thread.id),
			projectRoad(user.id, thread.id),
			publishedThreads(user.id)
		]);
	return {
		thread,
		timeline,
		open,
		decisions,
		order,
		sharing,
		comments,
		progress,
		reference,
		road,
		published: published.includes(thread.id),
		people: road ? ((await company(user.id, road.id))?.people ?? []) : [],
		pages: road ? await pagesOn(user.id, road.id) : [],
		reading: road ? await readingOn(user.id, road.id) : [],
		quizzes: road ? await quizzesOn(user.id, road.id) : []
	};
};

export const actions = {
	setNextStep: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const parsed = nextStepSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { nextStepError: parsed.error.issues[0].message });
		const { nextStep } = parsed.data;
		// a stop of the road is ticked on the road: a copy of its name would never finish it
		const road = nextStep ? await projectRoad(user.id, thread.id) : null;
		const same = !!nextStep && !!road && namesStop(road.stages, nextStep);
		await updateNextStep(user.id, thread.id, same ? null : nextStep);
	},

	finishNextStep: async ({ locals, params, cookies }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		await finishNextStep(user.id, thread.id, userToday(cookies));
	},

	edit: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const form = Object.fromEntries(await request.formData());
		const parsed = editThreadSchema.safeParse(form);
		if (!parsed.success) {
			return fail(400, {
				form: 'edit',
				values: form,
				errors: z.flattenError(parsed.error).fieldErrors
			});
		}
		const updated = await updateThread(user.id, thread.id, parsed.data);
		if (updated && updated.slug !== thread.slug) redirect(303, `/projects/${updated.slug}`);
		return { form: 'edit', saved: true };
	},

	pin: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const pinned = (await request.formData()).get('pinned') === '1';
		await setPinned(user.id, thread.id, pinned);
		return { pinned };
	},

	archive: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const archived = (await request.formData()).get('archived') === '1';
		await setArchived(user.id, thread.id, archived);
		return { archived };
	},

	// ---- sharing (owner only: requireThread looks up the project among the user's own)
	shareOn: async ({ locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		await enableShareLink(user.id, thread.id);
		return { shared: true };
	},

	shareOff: async ({ locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		await revokeShareLink(user.id, thread.id);
	},

	invite: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const parsed = inviteSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { shareError: parsed.error.issues[0].message });
		if (!(await hit(`invite:${user.id}`, 30, HOUR)).ok)
			return fail(429, { shareError: 'Too many invites. Try again later.' });
		const result = await inviteMember(user.id, thread.id, parsed.data.email, parsed.data.role);
		if (!result.ok) return fail(400, { shareError: result.error });
		// let them know by email, when email is set up (sent by the job queue)
		if (emailReady())
			await enqueue('invite-email', {
				to: parsed.data.email,
				inviter: user.name ?? user.email,
				project: thread.title
			});
		return { invited: result.name };
	},

	setRole: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		await requireThread(user.id, params.slug);
		const parsed = roleSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !(await setMemberRole(user.id, parsed.data.memberId, parsed.data.role)))
			return fail(400, { shareError: 'Could not change that' });
	},

	removeMember: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		await requireThread(user.id, params.slug);
		const id = z.uuid().safeParse((await request.formData()).get('memberId'));
		if (!id.success || !(await removeMember(user.id, id.data)))
			return fail(404, { shareError: 'Already removed' });
	},

	comment: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		return commentAction(user.id, thread.id, await request.formData());
	},

	deleteComment: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		await requireThread(user.id, params.slug);
		return deleteCommentAction(user.id, await request.formData());
	},

	delete: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const fd = await request.formData();
		if (fd.get('confirm') !== '1') return fail(400, { form: 'delete' });
		// without a choice nothing in it is lost
		const keep = fd.has('chosen') ? KEEP.filter((k) => fd.getAll('keep').includes(k)) : KEEP;
		const deleted = await deleteThread(user.id, thread.id, keep);
		if (deleted?.road) redirect(303, `/roadmap/${deleted.road}`);
		redirect(303, thread.roadOnly ? '/roadmap' : '/projects');
	},

	/** A roadmap that was kept becomes a project again. */
	revive: async ({ locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		await reviveThread(user.id, thread.id);
		redirect(303, `/projects/${thread.slug}`);
	}
} satisfies Actions;
