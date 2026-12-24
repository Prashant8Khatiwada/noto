import { everyNode } from '#lib/outline.js';
import { stopName } from '#lib/roadmap.js';
import { db } from '#lib/server/db/client.js';
import { ownRoads } from '#lib/server/repositories/roadmaps.js';
import { addDays, dayToDate, todayIn, type Day } from '#lib/utils/day.js';

// The seven days up to and including `to`, in the user's own time zone: what moved.
// What didn't isn't counted, apart from the one question that's been waiting longest.

const HOUR = 3_600_000;
const MOST = 300;
const title = (body: string) => {
	const { phase, title } = stopName(body);
	return phase ? `${phase}: ${title}` : title;
};

export async function lookBack(userId: string, to: Day, timeZone: string) {
	const from = addDays(to, -6);
	// a little wider than any time zone, then by the local day
	const about = {
		gte: new Date(dayToDate(from).getTime() - 15 * HOUR),
		lte: new Date(dayToDate(to).getTime() + 39 * HOUR)
	};
	const inWeek = (at: Date | null | undefined) => {
		const day = at && todayIn(timeZone, at);
		return !!day && day >= from && day <= to;
	};
	const link = { select: { title: true, slug: true } };
	const [closed, decisions, waiting, roads] = await Promise.all([
		db.item.findMany({
			where: { userId, status: 'DONE', parentId: null, type: { not: 'NOTE' }, closedAt: about },
			orderBy: { closedAt: 'desc' },
			take: MOST,
			select: {
				id: true,
				type: true,
				body: true,
				resolution: true,
				closedAt: true,
				thread: link,
				closedByDecision: { select: { title: true } }
			}
		}),
		db.decision.findMany({
			where: { userId, createdAt: about },
			orderBy: { createdAt: 'desc' },
			take: 50,
			select: { id: true, title: true, createdAt: true, thread: link }
		}),
		db.item.findFirst({
			where: {
				userId,
				type: 'LOOP',
				status: 'OPEN',
				parentId: null,
				createdAt: { lt: dayToDate(addDays(to, -14)) }
			},
			orderBy: { createdAt: 'asc' },
			select: { id: true, body: true, createdAt: true, thread: link }
		}),
		ownRoads(userId)
	]);
	const mine = closed.filter((i) => inWeek(i.closedAt));
	const done = mine
		.filter((i) => i.type === 'TODO')
		.map((i) => ({ id: i.id, title: title(i.body), project: i.thread }));
	const answered = mine
		.filter((i) => i.type === 'LOOP')
		.map((i) => ({
			id: i.id,
			title: title(i.body),
			answer: i.resolution || i.closedByDecision?.title || '',
			project: i.thread
		}));
	const decided = decisions.filter((d) => inWeek(d.createdAt));
	const moved = roads.flatMap((r) => {
		const steps = everyNode(r.stages).filter((n) => n.done && inWeek(n.item?.closedAt)).length;
		if (!steps) return [];
		// reached in the week in which the last thing in it was done
		const reached = r.stages.filter((s) => {
			const times = everyNode([s]).map((n) => n.item?.closedAt?.getTime() ?? 0);
			return s.done && inWeek(new Date(Math.max(...times)));
		}).length;
		const next = r.stages.find((s) => !s.done)?.title ?? null;
		return [{ id: r.id, title: r.title, stages: r.stages, steps, reached, next }];
	});
	return {
		from,
		to,
		roads: moved,
		done,
		answered,
		decided,
		waiting: waiting && { ...waiting, title: title(waiting.body) },
		counts: {
			done: done.length,
			stops: moved.reduce((n, r) => n + r.reached, 0),
			answered: answered.length,
			decided: decided.length
		}
	};
}
export type Week = Awaited<ReturnType<typeof lookBack>>;

export const isQuiet = (w: Week) =>
	!w.roads.length && !w.done.length && !w.answered.length && !w.decided.length;
