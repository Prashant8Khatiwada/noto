import { describe, expect, it } from 'vitest';
import {
	bend,
	freeze,
	inOrder,
	layRoad,
	lengthAt,
	morph,
	progress,
	stopName,
	type Stop
} from './roadmap.js';

const stop = (id: string, o: Partial<Stop> = {}): Stop => ({
	id,
	body: id,
	day: null,
	done: false,
	steps: [],
	place: 0,
	closed: null,
	...o
});

describe('roadmap', () => {
	it('orders what is done by when, then the rest as planned', () => {
		const stops = [
			stop('later', { place: 4, day: '2027-01-02' }),
			stop('sooner', { place: 2 }),
			stop('second', { done: true, closed: 20 }),
			stop('first', { done: true, closed: 10 })
		];
		expect(inOrder(stops).map((s) => s.id)).toEqual(['first', 'second', 'sooner', 'later']);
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
		// it begins at the first stop and ends at the goal
		expect(road.stops).toHaveLength(17);
		expect(road.stops[0].at).toBe(0);
		expect(road.stops[16].at).toBeCloseTo(road.length);
		expect(lengthAt(road, 0)).toBe(0);
		expect(lengthAt(road, 1)).toBeCloseTo(road.stops[1].at);
		expect(lengthAt(road, 1.5)).toBeCloseTo((road.stops[1].at + road.stops[2].at) / 2);
		expect(lengthAt(road, 16)).toBeCloseTo(road.length);
	});

	it('a goal alone has a bit of road before it', () => {
		for (const width of [360, 1120]) expect(layRoad(1, width).length).toBeGreaterThan(50);
	});

	it('an empty road is no road', () => {
		expect(layRoad(0, 900).stops).toEqual([]);
	});

	describe('in motion', () => {
		const far = (a: { x: number; y: number }, b: { x: number; y: number }) =>
			Math.hypot(a.x - b.x, a.y - b.y);
		const [was, now] = [layRoad(4, 900), layRoad(5, 900)]; // three stops, then four
		const old = freeze(was.pointAt, was, ['a', 'b', 'c']);
		const ids = ['a', 'new', 'c', 'b']; // one put in, two changed places

		it('begins as it was and ends as it will be', () => {
			const start = morph(old, now, ids, 0);
			expect(far(start(now.stops[0].at), was.stops[0])).toBeLessThan(3);
			expect(far(start(now.stops[2].at), was.stops[2])).toBeLessThan(3);
			expect(far(start(now.stops[3].at), was.stops[1])).toBeLessThan(3);
			expect(far(start(now.stops[4].at), was.stops[3])).toBeLessThan(3);
			const end = morph(old, now, ids, 1);
			for (const s of now.stops) expect(far(end(s.at), s)).toBeLessThan(0.5);
		});
		it('a new stop comes out of the line between its neighbours', () => {
			const middle = was.pointAt((was.stops[0].at + was.stops[2].at) / 2);
			expect(far(morph(old, now, ids, 0)(now.stops[1].at), middle)).toBeLessThan(4);
		});
		it('a pulled ring is under the finger and its neighbours stay', () => {
			const to = { x: 400, y: 300 };
			const p = bend(now.pointAt, now, 1, to, 1);
			expect(far(p(now.stops[1].at), to)).toBeLessThan(0.5);
			for (const i of [0, 2, 3]) expect(far(p(now.stops[i].at), now.stops[i])).toBeLessThan(0.5);
			const first = bend(now.pointAt, now, 0, to, 1);
			expect(far(first(0), to)).toBeLessThan(0.5);
			expect(far(first(now.stops[1].at), now.stops[1])).toBeLessThan(0.5);
		});
	});
});
