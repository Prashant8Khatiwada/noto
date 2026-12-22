import { db } from '#lib/server/db/client.js';
import { itemSelect, type ItemRowData } from '#lib/server/repositories/items.js';
import { todayIn, type Day } from '#lib/utils/day.js';

const LIMIT = 300;

export type TimelineDecision = {
	id: string;
	title: string;
	decision: string;
	reasoning: string;
	status: 'ACTIVE' | 'SUPERSEDED' | 'REVERSED';
	closed: { id: string; body: string }[];
};

export type TimelineEntry =
	| { kind: 'item'; key: string; at: Date; item: ItemRowData }
	| { kind: 'closed'; key: string; at: Date; item: ItemRowData }
	| { kind: 'decision'; key: string; at: Date; decision: TimelineDecision }
	| { kind: 'nextStep'; key: string; at: Date; text: string | null }
	| { kind: 'started'; key: string; at: Date };

export type TimelineDay = { day: Day; entries: TimelineEntry[] };

/**
 * Everything that happened in a project, in time order, grouped by the user's
 * calendar day: lines written, loops closed, decisions made, next steps set.
 * Replies and checklist steps stay inside their item rather than as entries.
 */
export async function projectTimeline(
	userId: string,
	thread: { id: string; createdAt: Date },
	timeZone: string,
	order: 'asc' | 'desc'
): Promise<{ days: TimelineDay[]; truncated: boolean }> {
	const [items, decisions, events] = await Promise.all([
		db.item.findMany({
			where: { userId, threadId: thread.id, parentId: null },
			orderBy: { createdAt: 'desc' },
			take: LIMIT,
			select: itemSelect
		}),
		db.decision.findMany({
			where: { userId, threadId: thread.id },
			orderBy: { decidedAt: 'desc' },
			take: LIMIT,
			select: {
				id: true,
				title: true,
				decision: true,
				reasoning: true,
				status: true,
				decidedAt: true,
				closedItems: { select: { id: true, body: true }, orderBy: { createdAt: 'asc' } }
			}
		}),
		db.threadEvent.findMany({
			where: { userId, threadId: thread.id },
			orderBy: { createdAt: 'desc' },
			take: LIMIT,
			select: { id: true, type: true, text: true, createdAt: true }
		})
	]);

	const entries: TimelineEntry[] = [];
	for (const item of items) {
		entries.push({ kind: 'item', key: `i-${item.id}`, at: item.createdAt, item });
		// a loop closed by a decision shows as part of that decision instead
		if (item.closedAt && item.status !== 'OPEN' && !item.closedByDecision) {
			entries.push({ kind: 'closed', key: `c-${item.id}`, at: item.closedAt, item });
		}
	}
	for (const d of decisions) {
		const { decidedAt, closedItems, ...rest } = d;
		entries.push({
			kind: 'decision',
			key: `d-${d.id}`,
			at: decidedAt,
			decision: { ...rest, closed: closedItems }
		});
	}
	for (const e of events) {
		entries.push({ kind: 'nextStep', key: `e-${e.id}`, at: e.createdAt, text: e.text });
	}
	const truncated = items.length === LIMIT;
	if (!truncated) entries.push({ kind: 'started', key: 'started', at: thread.createdAt });

	entries.sort((a, b) =>
		order === 'asc' ? a.at.getTime() - b.at.getTime() : b.at.getTime() - a.at.getTime()
	);

	const days: TimelineDay[] = [];
	for (const entry of entries) {
		const day = todayIn(timeZone, entry.at);
		const last = days.at(-1);
		if (last?.day === day) last.entries.push(entry);
		else days.push({ day, entries: [entry] });
	}
	return { days, truncated };
}
