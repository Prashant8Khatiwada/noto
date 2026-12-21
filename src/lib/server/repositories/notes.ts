import { db } from '#lib/server/db/client.js';
import type { EntryKind } from '#lib/server/generated/prisma/client.js';

type Filters = { kind: EntryKind | 'ALL'; project?: string };

/** All notes across the user's projects, newest first. */
export function listNotes(userId: string, f: Filters) {
	return db.entry.findMany({
		where: {
			userId,
			...(f.kind !== 'ALL' && { kind: f.kind }),
			...(f.project && { threadId: f.project })
		},
		orderBy: { createdAt: 'desc' },
		take: 100,
		select: {
			id: true,
			kind: true,
			body: true,
			createdAt: true,
			thread: { select: { title: true, slug: true } }
		}
	});
}
