import { describe, expect, it } from 'vitest';
import { decisionInputSchema, titleFrom } from './decision.js';

describe('decision titles', () => {
	it('short decisions are their own title', () => {
		expect(titleFrom('Rent in Kreuzberg')).toBe('Rent in Kreuzberg');
	});
	it('only the first line counts', () => {
		expect(titleFrom('Use Postgres\nbecause of FTS')).toBe('Use Postgres');
	});
	it('long ones are cut at a word, with an ellipsis', () => {
		const long =
			'Rent the flat near the office instead of the one near the park, even though it is louder';
		const t = titleFrom(long);
		expect(t.length).toBeLessThanOrEqual(81);
		expect(t.endsWith('…')).toBe(true);
		expect(long.startsWith(t.slice(0, -1))).toBe(true);
		expect(t.at(-2)).not.toBe(' ');
	});
	it('the schema fills in a missing title, and keeps a given one', () => {
		const base = { decision: 'Rent in Kreuzberg', reasoning: 'Commute' };
		expect(decisionInputSchema.parse(base).title).toBe('Rent in Kreuzberg');
		expect(decisionInputSchema.parse({ ...base, title: '  ' }).title).toBe('Rent in Kreuzberg');
		expect(decisionInputSchema.parse({ ...base, title: 'Where to live' }).title).toBe(
			'Where to live'
		);
	});
});
