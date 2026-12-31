import { describe, expect, it } from 'vitest';
import { restoresLeft, streakOf, toNextRestore } from './streak.js';
import { addDays, type Day } from './utils/day.js';

const today = '2026-12-31' as Day;
/** days ago */
const ago = (...n: number[]) => n.map((x) => addDays(today, -x));
const of = (moved: number[], restored: number[] = []) =>
	streakOf(ago(...moved), ago(...restored), today);

describe('a streak', () => {
	it('counts the days something was done', () => {
		expect(of([])).toEqual({
			days: 0,
			today: false,
			last: false,
			best: 0,
			lost: 0,
			joinOn: today
		});
		expect(of([0])).toMatchObject({ days: 1, today: true });
		expect(of([0, 1, 2, 2])).toMatchObject({ days: 3, best: 3 });
	});
	it('forgives two days, and says when it is the last one', () => {
		expect(of([1, 2])).toMatchObject({ days: 2, today: false, last: false });
		expect(of([0, 3, 4])).toMatchObject({ days: 3, lost: 0 });
		expect(of([3, 4])).toMatchObject({ days: 2, last: true });
	});
	it('breaks after that, and remembers what was lost for a while', () => {
		expect(of([4, 5, 6])).toMatchObject({ days: 0, last: false, best: 3, lost: 3 });
		expect(of([0, 4, 5, 6])).toMatchObject({ days: 1, best: 3, lost: 3 });
		expect(of([20, 21, 22])).toMatchObject({ days: 0, best: 3, lost: 0 });
		expect(of([9])).toMatchObject({ lost: 0 });
	});
	it('is brought back by a restore, which is no day itself', () => {
		expect(of([4, 5, 6], [0])).toMatchObject({ days: 3, today: false, lost: 0 });
		expect(of([0, 4, 5, 6], [0])).toMatchObject({ days: 4, today: true, lost: 0 });
	});
	it('is brought back too when a new one has begun already', () => {
		const moved = [1, 2, 8, 9, 10];
		const broken = of(moved);
		expect(broken).toMatchObject({ days: 2, lost: 3, joinOn: addDays(today, -2) });
		expect(streakOf(ago(...moved), [broken.joinOn], today)).toMatchObject({ days: 5, lost: 0 });
	});
	it('does not live on a restore for ever', () => {
		expect(of([10, 11, 12], [5])).toMatchObject({ days: 0, lost: 3 });
	});
	it('gives one restore, and one for every hundred points', () => {
		expect(restoresLeft(0, 0)).toBe(1);
		expect(restoresLeft(90, 1)).toBe(0);
		expect(restoresLeft(210, 1)).toBe(2);
		expect(restoresLeft(0, 3)).toBe(0);
		expect(toNextRestore(0)).toBe(100);
		expect(toNextRestore(130)).toBe(70);
	});
});
