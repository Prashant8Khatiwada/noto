import { describe, expect, it } from 'vitest';
import { digestDue, hourIn, weekDue } from './reminders.js';

// 2026-12-22 02:30 UTC = 08:15 in Kathmandu (UTC+5:45), 21:30 the day before in New York
const now = new Date('2026-12-22T02:30:00Z');

describe('digest timing', () => {
	it('reads the hour in the user’s time zone', () => {
		expect(hourIn('Asia/Kathmandu', now)).toBe(8);
		expect(hourIn('America/New_York', now)).toBe(21);
		expect(hourIn('Not/AZone', now)).toBe(2);
	});
	it('is due at or after the hour, once per local day', () => {
		const ktm = { digestHour: 8, timeZone: 'Asia/Kathmandu', lastDigestOn: null };
		expect(digestDue(ktm, now)).toBe('2026-12-22');
		expect(digestDue({ ...ktm, digestHour: 9 }, now)).toBeNull();
		expect(digestDue({ ...ktm, lastDigestOn: new Date('2026-12-22T00:00:00Z') }, now)).toBeNull();
		expect(digestDue({ ...ktm, lastDigestOn: new Date('2026-12-21T00:00:00Z') }, now)).toBe(
			'2026-12-22'
		);
	});
	it('uses the local date, not UTC', () => {
		const ny = { digestHour: 7, timeZone: 'America/New_York', lastDigestOn: null };
		expect(digestDue(ny, now)).toBe('2026-12-21');
	});
	it('looks back once, on its day of the week there', () => {
		// a Tuesday in Kathmandu, still Monday in New York
		const r = { digestHour: 8, timeZone: 'Asia/Kathmandu', weekDay: 2, lastWeekOn: null };
		expect(weekDue(r, now)).toBe('2026-12-22');
		expect(weekDue({ ...r, weekDay: 1 }, now)).toBeNull();
		expect(weekDue({ ...r, weekDay: 1, timeZone: 'America/New_York' }, now)).toBe('2026-12-21');
		expect(weekDue({ ...r, lastWeekOn: new Date('2026-12-22T00:00:00Z') }, now)).toBeNull();
		expect(weekDue({ ...r, digestHour: 9 }, now)).toBeNull();
	});
});
