import { db } from '#lib/server/db/client.js';
import { decisionsToRevisit } from '#lib/server/repositories/decisions.js';
import { countOpen, dueItems } from '#lib/server/repositories/items.js';
import type { Day } from '#lib/utils/day.js';

const STALE_DAYS = 7;

export async function getTodayOverview(userId: string, today: Day) {
	const staleBefore = new Date(Date.now() - STALE_DAYS * 24 * 60 * 60 * 1000);

	const [activeCount, openCount, itemCount, recentThreads, due, staleThreads, revisitDecisions] =
		await Promise.all([
			db.thread.count({ where: { userId, status: 'ACTIVE' } }),
			countOpen(userId),
			db.item.count({ where: { userId } }),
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
					items: {
						where: { type: 'NOTE', parentId: null },
						orderBy: { createdAt: 'desc' },
						take: 1,
						select: { body: true, createdAt: true }
					}
				}
			}),
			dueItems(userId, today),
			db.thread.findMany({
				where: { userId, status: 'ACTIVE', lastActivityAt: { lt: staleBefore } },
				orderBy: { lastActivityAt: 'asc' },
				take: 5,
				select: { id: true, title: true, slug: true, lastActivityAt: true }
			}),
			decisionsToRevisit(userId)
		]);

	return { activeCount, openCount, itemCount, recentThreads, due, staleThreads, revisitDecisions };
}
