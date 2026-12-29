import { db } from '#lib/server/db/client.js';
import { isTaken } from '#lib/server/db/taken.js';
import { hashToken } from '#lib/server/auth/session.js';
import { AI_LIMITS, aiDayKey, peek } from '#lib/server/rate-limit.js';
import { MAX_TOTAL_BYTES } from './attachments.js';

export function passwordHashOf(userId: string) {
	return db.user
		.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } })
		.then((u) => u.passwordHash);
}

export async function updateProfile(userId: string, data: { name: string; email: string }) {
	const taken = await db.user.findFirst({
		where: { email: data.email, id: { not: userId } },
		select: { id: true }
	});
	if (taken) return false;
	try {
		await db.user.update({ where: { id: userId }, data });
	} catch (e) {
		if (isTaken(e)) return false;
		throw e;
	}
	return true;
}

export function setPasswordHash(userId: string, passwordHash: string) {
	return db.user.update({ where: { id: userId }, data: { passwordHash } });
}

/** Signed-in devices, newest activity first; `current` marks this one. */
export async function listSessions(userId: string, currentToken: string | null) {
	const current = currentToken ? hashToken(currentToken) : null;
	const rows = await db.session.findMany({
		where: { userId, expiresAt: { gt: new Date() } },
		orderBy: [{ lastSeenAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
		select: { id: true, userAgent: true, createdAt: true, lastSeenAt: true }
	});
	// the id is a hash of the token, but keep even that off the page: use a short handle
	return rows.map((r) => ({
		handle: r.id.slice(0, 16),
		userAgent: r.userAgent,
		createdAt: r.createdAt,
		lastSeenAt: r.lastSeenAt,
		current: r.id === current
	}));
}

/** Signs out one device by its handle; never the current one (use Log out for that). */
export async function revokeSession(userId: string, handle: string, currentToken: string | null) {
	const current = currentToken ? hashToken(currentToken) : null;
	const { count } = await db.session.deleteMany({
		where: { userId, id: { startsWith: handle, ...(current && { not: current }) } }
	});
	return count > 0;
}

export async function usage(userId: string) {
	const day = new Date().toISOString().slice(0, 10);
	const [aiToday, files, items, projects, decisions] = await Promise.all([
		peek(aiDayKey(userId, day)),
		db.attachment.aggregate({ where: { userId }, _sum: { size: true }, _count: true }),
		db.item.count({ where: { userId } }),
		db.thread.count({ where: { userId, roadOnly: false } }),
		db.decision.count({ where: { userId } })
	]);
	return {
		aiToday,
		aiDaily: AI_LIMITS.daily,
		fileBytes: files._sum.size ?? 0,
		fileCount: files._count,
		fileLimit: MAX_TOTAL_BYTES,
		items,
		projects,
		decisions
	};
}

/** Deletes the account and everything in it (every table cascades from User). */
export function deleteAccount(userId: string) {
	return db.user.delete({ where: { id: userId } });
}
