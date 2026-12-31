import { db } from '#lib/server/db/client.js';
import { stopFor } from '#lib/server/repositories/journal.js';
import { setItemStatus } from '#lib/server/repositories/items.js';
import { reminderSettings } from '#lib/server/repositories/reminders.js';
import type { Reached } from '#lib/journal.js';
import type { ItemStatus } from '#lib/server/generated/prisma/enums.js';
import { restoresLeft, streakOf, type Standing } from '#lib/streak.js';
import { addDays, dateToDay, dayToDate, todayIn, type Day } from '#lib/utils/day.js';

// Points and the streak. A day counts once something on a road was ticked, a page
// written or a quiz answered.

export async function standing(userId: string, today: Day): Promise<Standing> {
	const [days, sum, quizzes] = await Promise.all([
		db.streakDay.findMany({
			where: { userId },
			select: { day: true, moved: true, restored: true }
		}),
		db.journalPage.aggregate({ where: { userId }, _sum: { points: true } }),
		db.quizResult.aggregate({ where: { userId }, _sum: { points: true } })
	]);
	const pick = (of: 'moved' | 'restored') => days.filter((d) => d[of]).map((d) => dateToDay(d.day));
	const moved = pick('moved');
	const restored = pick('restored');
	const points = (sum._sum.points ?? 0) + (quizzes._sum.points ?? 0);
	return {
		...streakOf(moved, restored, today),
		points,
		restores: restoresLeft(points, restored.length),
		week: Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => ({
			day,
			moved: moved.includes(day)
		}))
	};
}

/** Something was done on this day. */
export async function moveOn(userId: string, day: Day) {
	const at = { userId, day: dayToDate(day) };
	await db.streakDay.upsert({
		where: { userId_day: at },
		create: { ...at, moved: true },
		update: { moved: true }
	});
}

/** Their day, where no browser says what time it is there. */
export const dayOf = async (userId: string): Promise<Day> =>
	todayIn((await reminderSettings(userId)).timeZone);

/** Brings a broken streak back. */
export async function restoreStreak(userId: string, today: Day) {
	const { lost, restores, joinOn } = await standing(userId, today);
	if (!lost) return 'whole' as const;
	if (!restores) return 'none' as const;
	const at = { userId, day: dayToDate(joinOn) };
	await db.streakDay.upsert({
		where: { userId_day: at },
		create: { ...at, restored: true },
		update: { restored: true }
	});
	return 'ok' as const;
}

/** The stop a line of a road belongs to. */
async function stopOver(userId: string, nodeId: string) {
	let id = nodeId;
	for (;;) {
		const node = await db.roadNode.findUnique({ where: { id }, select: { parentId: true } });
		if (!node) return null;
		if (!node.parentId) return stopFor(userId, id).then((at) => at && { id, ...at });
		id = node.parentId;
	}
}

/**
 * Ticks a line with `run` (true when it worked). A tick makes the day count; the stop is
 * given back when this was the last thing to do there.
 */
export async function ticking(
	userId: string,
	line: { id: string; on: boolean; day: Day },
	run: () => Promise<boolean>
): Promise<Reached | null> {
	const before = line.on ? await stopOver(userId, line.id) : null;
	if (!(await run()) || !line.on) return null;
	await moveOn(userId, line.day);
	if (!before || before.done) return null;
	const now = await stopOver(userId, line.id);
	if (!now?.done) return null;
	const { id, stop, road, place, places, finished, page, quiz } = now;
	return { id, stop, road, place, places, finished, page, quiz };
}

/** Finishes, drops or reopens a to-do or question; one on a road is a step on it. */
export async function setStatus(
	userId: string,
	id: string,
	status: ItemStatus,
	resolution: string | null,
	day: Day
) {
	const item = await db.item.findFirst({ where: { id, userId }, select: { nodeId: true } });
	let result = 'missing' as Awaited<ReturnType<typeof setItemStatus>>;
	const run = async () => {
		result = await setItemStatus(userId, id, status, resolution);
		return result === 'ok';
	};
	let reached: Reached | null = null;
	if (item?.nodeId)
		reached = await ticking(userId, { id: item.nodeId, on: status === 'DONE', day }, run);
	else await run();
	return { result, reached };
}
