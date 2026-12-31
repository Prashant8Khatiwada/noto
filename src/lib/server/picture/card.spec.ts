import { describe, expect, it } from 'vitest';
import { LOOKS, SHAPES, type Look, type Shape } from '#lib/journal.js';
import { drawCard, type Card } from './card.js';

const card = (more: Partial<Card> = {}): Card => ({
	shape: 'square',
	look: 'paper',
	text: 'Start before you feel ready',
	quote: true,
	road: 'Learn <Python>',
	stop: 'Lists',
	place: 2,
	places: 9,
	photo: null,
	...more
});
describe('the picture to post', () => {
	it('draws every shape and look, for any length of text and road', () => {
		const texts = [
			['a', 1],
			['word '.repeat(84), 3],
			['x'.repeat(400), 60],
			['', 8]
		] as const;
		const looks = Object.keys(LOOKS) as Look[];
		let n = 0;
		for (const shape of Object.keys(SHAPES) as Shape[])
			for (const photo of [null, 'data:x'])
				for (const [text, places] of texts) {
					// the look only changes colours: each in turn
					const look = looks[n++ % looks.length];
					const svg = drawCard(card({ shape, look, photo, text, places, place: places }));
					expect(svg).not.toMatch(/NaN|undefined|Infinity/);
					expect(svg).toContain(`width="${SHAPES[shape].w}" height="${SHAPES[shape].h}"`);
				}
	});
	it('escapes names, and never says one stop twice', () => {
		expect(drawCard(card())).not.toContain('<Python>');
		expect(drawCard(card())).toContain('Stop 2 of 9: Lists');
		expect(drawCard(card({ text: 'Lists' }))).not.toContain('of 9: Lists');
	});
});
