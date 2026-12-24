import { todayIn, weekdayOf } from '#lib/utils/day.js';

/** The hour (0-23) it is now in a time zone. */
export function hourIn(timeZone: string, now = new Date()) {
	try {
		const h = new Intl.DateTimeFormat('en-GB', {
			timeZone,
			hour: '2-digit',
			hourCycle: 'h23'
		}).format(now);
		return Number(h);
	} catch {
		return now.getUTCHours();
	}
}

/**
 * Is a digest due? At or past the chosen hour in the user's own time zone, and
 * not yet sent that local day (so a missed check still sends later that day).
 * Returns the local day to send for, or null.
 */
export function digestDue(
	r: { digestHour: number; timeZone: string; lastDigestOn: Date | null },
	now = new Date()
): string | null {
	const today = todayIn(r.timeZone, now);
	if (r.lastDigestOn?.toISOString().slice(0, 10) === today) return null;
	return hourIn(r.timeZone, now) >= r.digestHour ? today : null;
}

/** The same for the look back at the week: only on its day of the week. */
export function weekDue(
	r: { digestHour: number; timeZone: string; weekDay: number; lastWeekOn: Date | null },
	now = new Date()
): string | null {
	const today = digestDue({ ...r, lastDigestOn: r.lastWeekOn }, now);
	return today && weekdayOf(today) === r.weekDay ? today : null;
}
