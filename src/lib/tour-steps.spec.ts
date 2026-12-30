import { describe, expect, it } from 'vitest';
import { TOURS } from './tour-steps.js';

describe('the tours', () => {
	it('stay small', () => {
		for (const t of TOURS) {
			expect(t.steps.length, t.id).toBeGreaterThan(0);
			expect(t.steps.length, t.id).toBeLessThanOrEqual(4);
			for (const s of t.steps) expect(s.text.length, s.title).toBeLessThanOrEqual(130);
		}
	});
	it('have names of their own', () => {
		expect(new Set(TOURS.map((t) => t.id)).size).toBe(TOURS.length);
	});
});
