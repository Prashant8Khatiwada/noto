import { db } from '#lib/server/db/client.js';
import { decisionsToRevisit } from '#lib/server/repositories/decisions.js';

const STALE_DAYS = 7;

export async function getTodayOverview(userId: string) {
	const staleBefore = new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000);

	const [activeCount, openLoopCount, recentThreads, openLoops, staleThreads, revisitDecisions] =
		await Promise.all([
			db.thread.count({ where: { userId, status: 'ACTIVE' } }),

			db.openLoop.count({ where: { userId, status: 'OPEN' } }),

			db.thread.findMany({
				where: { userId, status: 'ACTIVE' },
				orderBy: { lastActivityAt: 'desc' },
				take: 5,
				select: {
					id: true,
					title: true,
					slug: true,
					kind: true,
					nextStep: true,
					lastActivityAt: true,
					entries: {
						orderBy: { createdAt: 'desc' },
						take: 1,
						select: { body: true, createdAt: true }
					}
				}
			}),

			db.openLoop.findMany({
				where: { userId, status: 'OPEN' },
				orderBy: [{ dueAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
				take: 20,
				select: {
					id: true,
					title: true,
					kind: true,
					dueAt: true,
					createdAt: true,
					thread: { select: { title: true, slug: true } }
				}
			}),

			db.thread.findMany({
				where: { userId, status: 'ACTIVE', lastActivityAt: { lt: staleBefore } },
				orderBy: { lastActivityAt: 'asc' },
				take: 5,
				select: { id: true, title: true, slug: true, lastActivityAt: true }
			}),

			decisionsToRevisit(userId)
		]);

	return { activeCount, openLoopCount, recentThreads, openLoops, staleThreads, revisitDecisions };
}
