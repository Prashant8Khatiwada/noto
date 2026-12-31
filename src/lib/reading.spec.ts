import { describe, expect, it } from 'vitest';
import { lookSchema, textStyle, THEMES, themeStyle, USUAL } from './reading.js';

const light = (hex: string) => {
	const [r, g, b] = [1, 3, 5]
		.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
		.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
	const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

describe('reading themes', () => {
	for (const t of THEMES) {
		const c = t.colours;
		if (!c) continue;
		it(`${t.name}: every colour can be read, on the page and in a box`, () => {
			for (const on of [c.page, c.box]) {
				expect(contrast(c.ink, on), 'ink').toBeGreaterThan(8);
				for (const k of ['soft', 'link', 'h1', 'h2', 'h3', 'bold', 'italic', 'word', 'string'])
					expect(contrast(c[k as 'soft'], on), k).toBeGreaterThan(4.5);
			}
		});
		it(`${t.name}: soft, never black on white`, () => {
			expect(contrast(c.ink, c.page)).toBeLessThan(14);
		});
	}
	it('leaves the app as it is without one, and the words without colours when asked', () => {
		expect(themeStyle('app')).toBe('');
		expect(themeStyle('paper')).toContain('--read-h1');
		expect(themeStyle('paper', false)).not.toContain('--read-');
	});
	it('keeps what it knows of what was saved', () => {
		const look = lookSchema.parse({ theme: 'gone', size: 999, font: 'serif' });
		expect(look).toEqual({ ...USUAL, font: 'serif' });
		expect(textStyle(look)).toContain('Georgia');
	});
});
