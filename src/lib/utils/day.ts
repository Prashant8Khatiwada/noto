// A "day" is a calendar date string, YYYY-MM-DD, in the user's own time zone.
// Item.day is stored as a Postgres DATE, which Prisma hands over as UTC midnight.

export type Day = string;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar date: rejects 2027-02-30, which Date would quietly turn into March 2. */
export function isDay(s: string): s is Day {
	if (!DAY_RE.test(s)) return false;
	const d = new Date(`${s}T00:00:00Z`);
	return !isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

/** Today's date in a time zone, e.g. todayIn('Asia/Kathmandu') -> '2026-12-21'. */
export function todayIn(timeZone: string, now = new Date()): Day {
	try {
		// en-CA formats as YYYY-MM-DD
		return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
	} catch {
		return now.toISOString().slice(0, 10);
	}
}

export const dayToDate = (day: Day) => new Date(`${day}T00:00:00Z`);
export const dateToDay = (d: Date): Day => d.toISOString().slice(0, 10);

export function addDays(day: Day, n: number): Day {
	const d = dayToDate(day);
	d.setUTCDate(d.getUTCDate() + n);
	return dateToDay(d);
}

/** Whole days from a to b (b - a). */
export const daysBetween = (a: Day, b: Day) =>
	Math.round((dayToDate(b).getTime() - dayToDate(a).getTime()) / 864e5);

/** 'Today', 'Tomorrow', 'Yesterday', 'Fri', 'Jan 5', 'Jan 5, 2028' */
export function dayLabel(day: Day, today: Day): string {
	const diff = daysBetween(today, day);
	if (diff === 0) return 'Today';
	if (diff === 1) return 'Tomorrow';
	if (diff === -1) return 'Yesterday';
	const d = dayToDate(day);
	if (diff > 1 && diff < 7)
		return d.toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });
	const sameYear = day.slice(0, 4) === today.slice(0, 4);
	return d.toLocaleDateString('en', {
		month: 'short',
		day: 'numeric',
		...(sameYear ? {} : { year: 'numeric' }),
		timeZone: 'UTC'
	});
}

/** 0 for Sunday, 6 for Saturday. */
export const weekdayOf = (day: Day) => dayToDate(day).getUTCDay();

/** 'December 14 – 20', 'December 28 – January 3' */
export function spanLabel(from: Day, to: Day): string {
	const say = (day: Day, month: boolean) =>
		dayToDate(day).toLocaleDateString('en', {
			...(month && { month: 'long' }),
			day: 'numeric',
			timeZone: 'UTC'
		});
	return `${say(from, true)} – ${say(to, from.slice(0, 7) !== to.slice(0, 7))}`;
}

/** 'Monday, December 21' */
export const longDayLabel = (day: Day) =>
	dayToDate(day).toLocaleDateString('en', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC'
	});
