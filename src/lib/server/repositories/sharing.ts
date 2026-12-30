import { randomBytes } from 'node:crypto';
import { db } from '#lib/server/db/client.js';
import type { MemberRole, Prisma } from '#lib/server/generated/prisma/client.js';
import { record } from './activity.js';
import { itemSelect } from './items.js';

// Sharing a project: a read-only link, and invited members (viewer or commenter).
// Members never get write access to the project itself; everything here is read-only
// apart from comments.

const ownThread = (ownerId: string, threadId: string) =>
	db.thread.findFirst({
		where: { id: threadId, userId: ownerId, roadOnly: false },
		select: { id: true, title: true }
	});

// ---------------------------------------------------------------- owner

export async function shareStatus(ownerId: string, threadId: string) {
	const [link, members] = await Promise.all([
		db.shareLink.findFirst({
			where: { threadId, userId: ownerId, revokedAt: null },
			select: { token: true, createdAt: true }
		}),
		db.projectMember.findMany({
			where: { threadId, thread: { userId: ownerId } },
			orderBy: { createdAt: 'asc' },
			select: { id: true, role: true, user: { select: { name: true, email: true } } }
		})
	]);
	return { link, members };
}

/** Turns the read-only link on (the same link again if it's already on). */
export async function enableShareLink(ownerId: string, threadId: string) {
	const thread = await ownThread(ownerId, threadId);
	if (!thread) return null;
	const live = await db.shareLink.findFirst({
		where: { threadId, revokedAt: null },
		select: { token: true }
	});
	if (live) return live.token;
	const token = randomBytes(24).toString('base64url');
	await db.shareLink.create({ data: { userId: ownerId, threadId, token } });
	await record(db, ownerId, { what: 'project', did: 'shared', title: thread.title, threadId });
	return token;
}

/** Turns the link off; the old address stops working for good. */
export async function revokeShareLink(ownerId: string, threadId: string) {
	const { count } = await db.shareLink.updateMany({
		where: { threadId, userId: ownerId, revokedAt: null },
		data: { revokedAt: new Date() }
	});
	const thread = count ? await ownThread(ownerId, threadId) : null;
	if (thread)
		await record(db, ownerId, { what: 'project', did: 'unshared', title: thread.title, threadId });
	return count > 0;
}

export type InviteResult = { ok: true; name: string } | { ok: false; error: string };

export async function inviteMember(
	ownerId: string,
	threadId: string,
	email: string,
	role: MemberRole
): Promise<InviteResult> {
	const thread = await ownThread(ownerId, threadId);
	if (!thread) return { ok: false, error: 'Project not found' };
	const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true } });
	if (!user)
		return {
			ok: false,
			error: 'No Sketchroad account uses that email. Ask them to sign up first.'
		};
	if (user.id === ownerId) return { ok: false, error: "That's you: you own this project." };
	if ((await db.projectMember.count({ where: { threadId } })) >= 50)
		return { ok: false, error: 'A project can have up to 50 people.' };
	await db.projectMember.upsert({
		where: { threadId_userId: { threadId, userId: user.id } },
		create: { threadId, userId: user.id, role, invitedById: ownerId },
		update: { role }
	});
	await record(db, ownerId, {
		what: 'project',
		did: 'invited',
		title: thread.title,
		detail: user.name ?? email,
		threadId
	});
	return { ok: true, name: user.name ?? email };
}

export async function setMemberRole(ownerId: string, memberId: string, role: MemberRole) {
	const { count } = await db.projectMember.updateMany({
		where: { id: memberId, thread: { userId: ownerId } },
		data: { role }
	});
	return count > 0;
}

/** The owner removes someone, or a member leaves (memberId of their own membership). */
export async function removeMember(userId: string, memberId: string) {
	const { count } = await db.projectMember.deleteMany({
		where: { id: memberId, OR: [{ thread: { userId } }, { userId }] }
	});
	return count > 0;
}

// ---------------------------------------------------------------- members and link visitors

export function sharedWithMe(userId: string) {
	return db.projectMember.findMany({
		where: { userId },
		orderBy: { thread: { lastActivityAt: 'desc' } },
		select: {
			id: true,
			role: true,
			thread: {
				select: {
					id: true,
					title: true,
					nextStep: true,
					lastActivityAt: true,
					user: { select: { name: true } }
				}
			}
		}
	});
}

export function countSharedWithMe(userId: string) {
	return db.projectMember.count({ where: { userId } });
}

/** 'OWNER', the member's role, or null when this user can't see the project. */
export async function accessTo(userId: string, threadId: string) {
	const thread = await db.thread.findUnique({
		where: { id: threadId },
		select: { userId: true, members: { where: { userId }, select: { id: true, role: true } } }
	});
	if (!thread) return null;
	if (thread.userId === userId) return { role: 'OWNER' as const, memberId: null };
	const m = thread.members[0];
	return m ? { role: m.role, memberId: m.id } : null;
}

export async function threadIdForToken(token: string) {
	if (!/^[\w-]{20,64}$/.test(token)) return null;
	const link = await db.shareLink.findUnique({
		where: { token },
		select: { threadId: true, revokedAt: true }
	});
	return link && !link.revokedAt ? link.threadId : null;
}

/** What a viewer sees: no emails, no ids of people, nothing to change. */
export async function readOnlyProject(threadId: string) {
	const [thread, items, decisions] = await Promise.all([
		db.thread.findUniqueOrThrow({
			where: { id: threadId },
			select: {
				id: true,
				title: true,
				description: true,
				nextStep: true,
				lastActivityAt: true,
				user: { select: { name: true } }
			}
		}),
		db.item.findMany({
			where: { threadId, parentId: null },
			orderBy: { createdAt: 'desc' },
			take: 300,
			select: itemSelect
		}),
		db.decision.findMany({
			where: { threadId, status: 'ACTIVE' },
			orderBy: { decidedAt: 'desc' },
			take: 50,
			select: { id: true, title: true, decision: true, reasoning: true, decidedAt: true }
		})
	]);
	const { user, ...rest } = thread;
	return {
		project: { ...rest, ownerName: user.name?.split(' ')[0] ?? 'Someone' },
		items,
		decisions
	};
}

/**
 * A file someone else may open: a line of a project they can see links to it, and it
 * belongs to that project's owner. Otherwise anybody could link to a stranger's file
 * in a project of their own and read it there.
 */
const linkedFile = (fileId: string, thread: Prisma.ThreadWhereInput) =>
	db.attachment.findFirst({
		where: {
			id: fileId,
			user: { threads: { some: { ...thread, items: { some: linksTo(fileId) } } } }
		},
		select: { name: true, mime: true, data: true }
	});
// steps and replies are in the project too, so this finds them as well
const linksTo = (fileId: string) => ({ body: { contains: `/files/${fileId}` } });

export const fileInProject = (threadId: string, fileId: string) =>
	linkedFile(fileId, { id: threadId });

export const fileForMember = (userId: string, fileId: string) =>
	linkedFile(fileId, { members: { some: { userId } } });

// ---------------------------------------------------------------- comments

export function listComments(threadId: string) {
	return db.comment.findMany({
		where: { threadId },
		orderBy: { createdAt: 'asc' },
		take: 500,
		select: {
			id: true,
			body: true,
			createdAt: true,
			userId: true,
			user: { select: { name: true } }
		}
	});
}

export async function addComment(userId: string, threadId: string, body: string) {
	const access = await accessTo(userId, threadId);
	if (!access || access.role === 'VIEWER') return false;
	await db.$transaction([
		db.comment.create({ data: { userId, threadId, body } }),
		db.thread.update({ where: { id: threadId }, data: { lastActivityAt: new Date() } })
	]);
	return true;
}

/** Authors delete their own comments; the owner can delete any on their project. */
export async function deleteComment(userId: string, commentId: string) {
	const { count } = await db.comment.deleteMany({
		where: { id: commentId, OR: [{ userId }, { thread: { userId } }] }
	});
	return count > 0;
}
