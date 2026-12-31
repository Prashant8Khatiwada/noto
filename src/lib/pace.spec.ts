import { describe, expect, it } from 'vitest';
import { PaceMeter, paceOf, paceSchema, type Read } from './pace.js';

/** Reads at a pace, a screen of 200 words at a time. */
function reading(wpm: number, minutes: number, meter = new PaceMeter(), from = 0) {
	const got: Read[] = [];
	for (let s = 0; s <= minutes * 60; s++) {
		const words = from + Math.floor((s * wpm) / 60 / 180) * 180;
		const read = meter.step(words, 200, s);
		if (read) got.push(read);
	}
	const sum = (k: keyof Read) => got.reduce((n, r) => n + r[k], 0);
	return paceOf(sum('words'), sum('seconds'));
}

describe('reading pace', () => {
	it('is the usual one until something is known', () => {
		expect(paceOf()).toEqual({ wpm: 220, known: false });
	});
	it('comes close to the reader’s own', () => {
		for (const wpm of [90, 150, 320]) {
			const { wpm: found } = reading(wpm, 60);
			expect(Math.abs(found - wpm) / wpm).toBeLessThan(0.13);
		}
	});
	it('moves only a little at first', () => {
		const { wpm } = reading(100, 3);
		expect(wpm).toBeGreaterThan(150);
		expect(wpm).toBeLessThan(220);
	});
	it('leaves out jumps, skimming and breaks', () => {
		const m = new PaceMeter();
		m.step(0, 200, 0);
		expect(m.step(3000, 200, 60), 'a jump').toBeNull();
		for (let s = 61; s < 120; s++) expect(m.step(3000 + (s - 60) * 30, 200, s)).toBeNull();
		m.step(9000, 200, 200);
		expect(m.step(9180, 200, 2000), 'a break').toBeNull();
	});
	it('takes nothing impossible', () => {
		expect(paceSchema.safeParse({ words: 5000, seconds: 10 }).success).toBe(false);
		expect(paceSchema.safeParse({ words: 200, seconds: 60 }).success).toBe(true);
	});
});
