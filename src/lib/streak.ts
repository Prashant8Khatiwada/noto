// A streak: days on which someone moved on, by ticking a step or writing a page. A day or two
// off never hurts it; after more it's broken, and a restore brings it back.
import { daysBetween, type Day } from '#lib/utils/day.js';

/** So many days in a row can be missed. */
export const GRACE = 2;
/** A broken one can be brought back for so long. */
export const RESTORE_WITHIN = 14;
/** One restore to begin with, and another for every so many points. */
export const POINTS_A_RESTORE = 100;

export const restoresLeft = (points: number, used: number) =>
	Math.max(0, 1 + Math.floor(points / POINTS_A_RESTORE) - used);

export type Streak = {
	/** days moved on, in the streak that's going; 0 when none is */
	days: number;
	/** today counts already */
	today: boolean;
	/** without a step today it's broken tomorrow */
	last: boolean;
	/** the longest there has been */
	best: number;
	/** how long the one that broke was, while it can be brought back */
	lost: number;
	/** the day a restore goes on: where what's going now began, or today */
	joinOn: Day;
};

/**
 * `moved`: the days something was done; `restored`: the days a restore was used. A restore
 * joins its day to whatever was before it, and counts for nothing itself.
 */
export function streakOf(moved: Iterable<Day>, restored: Iterable<Day>, today: Day): Streak {
	const did = new Set([...moved].filter((d) => d <= today));
	const joins = new Set([...restored].filter((d) => d <= today));
	const points = [...new Set([...did, ...joins])].sort();
	// one after the other, with where each ends
	const runs: { days: number; from: Day; to: Day }[] = [];
	for (const day of points) {
		const run = runs.at(-1);
		const one = did.has(day) ? 1 : 0;
		if (run && (joins.has(day) || daysBetween(run.to, day) - 1 <= GRACE)) {
			run.days += one;
			run.to = day;
		} else runs.push({ days: one, from: day, to: day });
	}
	const missed = (run: { to: Day }) => Math.max(0, daysBetween(run.to, today) - 1);
	const end = runs.at(-1);
	const going = end && missed(end) <= GRACE ? end : null;
	const before = going ? runs.at(-2) : end;
	return {
		days: going?.days ?? 0,
		today: did.has(today),
		last: !!going?.days && !did.has(today) && missed(going) === GRACE,
		best: Math.max(0, ...runs.map((r) => r.days)),
		// one day is no streak to mourn
		lost: before && before.days > 1 && missed(before) < RESTORE_WITHIN ? before.days : 0,
		joinOn: going?.from ?? today
	};
}

/** How it stands, as every page shows it. */
export type Standing = Streak & {
	points: number;
	/** restores that can be used */
	restores: number;
	/** the last seven days, today last */
	week: { day: Day; moved: boolean }[];
};
/** Points until there's another restore. */
export const toNextRestore = (points: number) => POINTS_A_RESTORE - (points % POINTS_A_RESTORE);
