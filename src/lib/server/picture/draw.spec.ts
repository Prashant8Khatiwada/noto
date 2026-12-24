import { expect, it } from 'vitest';
import type { RoadPage } from '#lib/published.js';
import { drawRoad } from './draw.js';
import { widthOf, wrap } from './letters.js';

const stop = (title: string, more: Partial<RoadPage['stops'][number]> = {}) => ({
	phase: '',
	title,
	day: null,
	note: '',
	steps: [],
	links: [],
	...more
});
const page = (stops: RoadPage['stops'], title = 'My way'): RoadPage => ({
	title,
	author: 'Pen & Name',
	intro: '',
	stops,
	notes: [],
	decisions: []
});

it('breaks a text into lines that fit', () => {
	const hand = { size: 25 };
	const lines = (text: string, room: number, most: number) => wrap(text, room, most, hand);
	expect(lines('Dig the beds', 300, 3)).toEqual(['Dig the beds']);
	expect(lines('', 300, 3)).toEqual([]);
	for (const text of ['Build a trellis for all the beans', 'Donaudampfschifffahrtsgesellschaft']) {
		const some = lines(text, 110, 2);
		expect(some).toHaveLength(2);
		expect(some[1].endsWith('…')).toBe(true);
		for (const line of some) expect(widthOf(line, hand)).toBeLessThanOrEqual(110);
	}
});

it('draws every stop of a short road, in its own words', () => {
	const svg = drawRoad(page([stop('Dig', { phase: 'Week 1', icon: 'plane' }), stop('Plant <b>')]));
	for (const word of [
		'by Pen &#38; Name"',
		'"My way"',
		'"Week 1"',
		'"Dig"',
		'"Plant &#60;b&#62;"',
		'"2 stops"'
	])
		expect(svg).toContain(word);
	expect(svg).toContain('width="30"');
	expect(svg).not.toContain('more<');
});

it('counts the rest of a long one', () => {
	const svg = drawRoad(page(Array.from({ length: 12 }, (_, i) => stop(`Stop-${i + 1}`))));
	expect(svg).toContain('Stop-4');
	expect(svg).not.toContain('Stop-5');
	expect(svg).toContain('and 8 more');
});

it('leaves out what it has no letters for', () => {
	expect(drawRoad(page([stop('旅行 plan')], 'Trip 🚀 नेपाल'))).toContain('Trip नेपाल');
	expect(drawRoad(page([stop('旅行 plan')]))).not.toContain('旅行');
});
