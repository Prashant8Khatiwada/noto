import { describe, expect, it } from 'vitest';
import { inOrder, layRoad, lengthAt, progress, stopName, type Stop } from './roadmap.js';

const stop = (id: string, o: Partial<Stop> = {}): Stop => ({
	id,
	body: id,
	day: null,
	done: false,
	steps: [],
	written: 0,
	closed: null,
	...o
});

describe('roadmap', () => {
	it('orders done, then dated, then as written', () => {
		const stops = [
			stop('later', { written: 2 }),
			stop('dated', { written: 9, day: '2027-01-02' }),
			stop('sooner', { written: 1 }),
			stop('second', { done: true, closed: 20 }),
			stop('first', { done: true, closed: 10 })
		];
		expect(inOrder(stops).map((s) => s.id)).toEqual([
			'first',
			'second',
			'dated',
			'sooner',
			'later'
		]);
	});

	it('takes the phase out of the name', () => {
		expect(stopName('Month 4 — Domain work +ai')).toEqual({
			phase: 'Month 4',
			title: 'Domain work'
		});
		expect(stopName('Week 1: LLM fundamentals').phase).toBe('Week 1');
		expect(stopName('Call the bank')).toEqual({ phase: '', title: 'Call the bank' });
	});

	it('counts steps as part of the way, but only a done stop as reached', () => {
		const steps = (n: number) => [0, 1, 2].map((i) => ({ id: `${i}`, done: i < n }));
		expect(progress([stop('a', { done: true }), stop('b', { steps: steps(2) })])).toBe(1.5);
		expect(progress([stop('b', { steps: steps(3) })])).toBeLessThan(1);
		expect(progress([stop('a', { done: true })])).toBe(1);
	});

	it.each([360, 700, 1120, 1600])('the road passes through every stop at width %i', (width) => {
		const road = layRoad(17, width);
		for (const s of road.stops) {
			const p = road.pointAt(s.at);
			expect(Math.hypot(p.x - s.x, p.y - s.y)).toBeLessThan(0.5);
			expect(s.x).toBeGreaterThan(0);
			expect(s.x).toBeLessThan(width);
			expect(s.y).toBeLessThan(road.height);
		}
		// no jumps along the way
		for (let at = 5; at < road.length; at += 5) {
			const a = road.pointAt(at - 5);
			const b = road.pointAt(at);
			expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(5.1);
		}
		expect(lengthAt(road, 1)).toBeCloseTo(road.stops[0].at);
		expect(lengthAt(road, 17)).toBeCloseTo(road.length);
	});

	it('an empty road is no road', () => {
		expect(layRoad(0, 900).stops).toEqual([]);
	});
});
