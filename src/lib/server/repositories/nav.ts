import { db } from '#lib/server/db/client.js';
import { countOpen } from '#lib/server/repositories/items.js';

/** Badge counts for the sidebar. */
export async function navCounts(userId: string) {
	const [open, decisionsDue, shared] = await Promise.all([
		countOpen(userId),
		db.decision.count({ where: { userId, status: 'ACTIVE', revisitAt: { lte: new Date() } } }),
		db.projectMember.count({ where: { userId } })
	]);
	return { open, decisionsDue, shared };
}
