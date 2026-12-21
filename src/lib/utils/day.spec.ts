import { describe, expect, it } from 'vitest';
import { addDays, dayLabel, daysBetween, isDay, todayIn } from './day.js';

describe('day helpers', () => {
	it('todayIn uses the time zone', () => {
		const now = new Date('2026-12-21T20:00:00Z');
		expect(todayIn('UTC', now)).toBe('2026-12-21');
		expect(todayIn('Asia/Kathmandu', now)).toBe('2026-12-22'); // UTC+5:45
		expect(todayIn('America/Los_Angeles', now)).toBe('2026-12-21');
		expect(todayIn('Not/AZone', now)).toBe('2026-12-21'); // falls back to UTC
	});
	it('isDay only accepts real dates', () => {
		expect(isDay('2028-02-29')).toBe(true);
		expect(isDay('2027-02-29')).toBe(false);
		expect(isDay('2027-02-30')).toBe(false);
		expect(isDay('2027-13-01')).toBe(false);
		expect(isDay('27-1-1')).toBe(false);
	});
	it('addDays crosses months and years', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
	});
	it('daysBetween', () => {
		expect(daysBetween('2026-12-21', '2026-12-25')).toBe(4);
		expect(daysBetween('2026-12-21', '2026-12-18')).toBe(-3);
	});
	it('dayLabel', () => {
		const t = '2026-12-21';
		expect(dayLabel(t, t)).toBe('Today');
		expect(dayLabel('2026-12-22', t)).toBe('Tomorrow');
		expect(dayLabel('2026-12-20', t)).toBe('Yesterday');
		expect(dayLabel('2026-12-25', t)).toBe('Fri');
		expect(dayLabel('2026-12-01', t)).toBe('Dec 1');
		expect(dayLabel('2027-01-05', t)).toBe('Jan 5, 2027');
	});
});
