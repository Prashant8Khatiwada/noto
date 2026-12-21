import { db } from '#lib/server/db/client.js';
import type { EntryKind, OpenLoopKind } from '#lib/server/generated/prisma/client.js';

const touch = (threadId: string) =>
	db.thread.update({ where: { id: threadId }, data: { lastActivityAt: new Date() } });

export function addEntry(
	userId: string,
	threadId: string,
	data: { body: string; kind: EntryKind }
) {
	return db.$transaction([
		db.entry.create({ data: { ...data, userId, threadId } }),
		touch(threadId)
	]);
}

export function addOpenLoop(
	userId: string,
	threadId: string,
	data: { title: string; kind: OpenLoopKind }
) {
	return db.$transaction([
		db.openLoop.create({ data: { ...data, userId, threadId } }),
		touch(threadId)
	]);
}

export function resolveOpenLoop(userId: string, loopId: string, resolution: string | null) {
	return db.openLoop.updateMany({
		where: { id: loopId, userId, status: 'OPEN' },
		data: { status: 'RESOLVED', resolvedAt: new Date(), resolution }
	});
}
