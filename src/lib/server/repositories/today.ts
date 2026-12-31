import { db } from '#lib/server/db/client.js';
import { decisionsToRevisit } from '#lib/server/repositories/decisions.js';
import { carriedItems, dayItems, nextStops } from '#lib/server/repositories/items.js';
import type { Day } from '#lib/utils/day.js';

/**
 * The day page. `day` is the page being viewed; `today` is the user's actual
 * today. Unfinished items from earlier days only roll over onto today itself.
 */
export async function getDay(userId: string, day: Day, today: Day) {
	const isToday = day === today;
	const [items, carried, nextSteps, revisitDecisions, hasAnything, stops] = await Promise.all([
		dayItems(userId, day),
		isToday ? carriedItems(userId, today) : [],
		isToday
			? db.thread.findMany({
					where: { userId, status: 'ACTIVE', nextStep: { not: null } },
					orderBy: { lastActivityAt: 'desc' },
					take: 8,
					select: { id: true, title: true, slug: true, nextStep: true }
				})
			: [],
		isToday ? decisionsToRevisit(userId) : [],
		db.item.findFirst({ where: { userId }, select: { id: true } }).then(Boolean),
		isToday ? nextStops(userId) : []
	]);
	// the next stop of each roadmap, unless it's on the page already
	const onPage = new Set([...items, ...carried].map((i) => i.id));
	const upNext = stops.filter((s) => !onPage.has(s.id));
	// a next step that only names the stop shown under "Next on your roadmap" says nothing new
	const said = (t: { id: string; nextStep: string | null }) =>
		stops.some(
			(s) => s.thread?.id === t.id && (s.body === t.nextStep || s.body.endsWith(`: ${t.nextStep}`))
		);
	return {
		items,
		carried,
		nextSteps: nextSteps.filter((t) => !said(t)),
		revisitDecisions,
		hasAnything,
		upNext
	};
}
