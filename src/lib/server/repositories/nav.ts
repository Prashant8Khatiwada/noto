import { db } from '#lib/server/db/client.js';

/** Badge counts for the sidebar. */
export async function navCounts(userId: string) {
	const [openLoops, decisionsDue] = await Promise.all([
		db.openLoop.count({ where: { userId, status: 'OPEN' } }),
		db.decision.count({ where: { userId, status: 'ACTIVE', revisitAt: { lte: new Date() } } })
	]);
	return { openLoops, decisionsDue };
}
