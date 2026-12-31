import type { Standing } from '#lib/streak.js';

export const daysInARow = (n: number) => (n === 1 ? '1 day so far' : `${n} days in a row`);
/** How today stands, in one line. */
export function todaySays(s: Standing): string {
	if (s.today) return 'Today counts.';
	if (s.last) return 'Tick a step today to keep it.';
	return s.days ? 'Tick a step and today counts too.' : 'Tick a step on a road to begin one.';
}
