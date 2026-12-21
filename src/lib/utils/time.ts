const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(date: Date) {
	const diff = (date.getTime() - Date.now()) / 1000;
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		['year', 31536000],
		['month', 2592000],
		['week', 604800],
		['day', 86400],
		['hour', 3600],
		['minute', 60]
	];
	for (const [unit, secs] of units) {
		if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
	}
	return 'just now';
}

export const isOverdue = (due: Date | null) => !!due && due.getTime() < Date.now();

/** Formats a date for <input type="date"> (YYYY-MM-DD), or '' for none. */
export const toDateInput = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : '');

/** For date-only values (stored as UTC midnight), so they show the same day everywhere. */
export const formatDay = (d: Date) => d.toLocaleDateString(undefined, { timeZone: 'UTC' });
