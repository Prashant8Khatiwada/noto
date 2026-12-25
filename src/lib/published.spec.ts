import { describe, expect, it } from 'vitest';
import { linesOfPage } from './road-draft.js';
import type { NodeKind } from './outline.js';
import {
	isOurName,
	isOption,
	linksIn,
	makePage,
	readerKeys,
	readTicks,
	type Choices
} from './published.js';

type Part = { level: number; kind: NodeKind; title: string; url: string; note: string };
const part = (p: Partial<Part>): Part => ({
	level: 1,
	kind: 'STEP',
	title: '',
	url: '',
	note: '',
	...p
});
const from: Parameters<typeof makePage>[0] = {
	stops: [
		{
			id: 'a',
			label: 'Week 1',
			title: 'Read the guide +ai',
			icon: 'book',
			day: '2026-12-30',
			note: 'On its page',
			parts: [
				part({ title: 'Chapter one +ai' }),
				part({ title: 'Chapter two', url: 'https://a.example/2' }),
				part({ kind: 'LINK', title: 'the guide', url: 'https://a.example/g' })
			]
		},
		{ id: 'b', label: '', title: 'Quit my job', icon: '', day: null, note: 'secret', parts: [] },
		{
			id: 'c',
			label: '',
			title: 'Somewhere',
			icon: '',
			day: null,
			note: 'On its page',
			parts: [part({ title: 'Left out' })]
		}
	],
	notes: [
		{ id: 'n1', body: '# Good sites +resources\nhttps://c.example' },
		{ id: 'n2', body: 'Private thought' }
	],
	decisions: [{ id: 'd1', title: 'T', decision: 'D', reasoning: 'R' }]
};
const choices: Choices = {
	title: 'My way',
	author: 'Ann',
	intro: '',
	dates: false,
	stops: [
		{ id: 'a', on: true, steps: true, note: 'Start here' },
		{ id: 'b', on: false, steps: true, note: 'written, then left out' },
		{ id: 'c', on: true, steps: false, note: null }
	],
	notes: ['n1'],
	decisions: []
};

describe('makePage', () => {
	it('holds only what was chosen', () => {
		const page = makePage(from, choices);
		expect(page.stops).toEqual([
			{
				phase: 'Week 1',
				title: 'Read the guide',
				icon: 'book',
				day: null,
				note: 'Start here',
				steps: ['Chapter one', '[Chapter two](https://a.example/2)'],
				links: [{ label: 'the guide', url: 'https://a.example/g' }]
			},
			{ phase: '', title: 'Somewhere', day: null, note: 'On its page', steps: [], links: [] }
		]);
		expect(page.notes).toEqual(['# Good sites\nhttps://c.example']);
		expect(JSON.stringify(page)).not.toMatch(/secret|Quit|left out|Private|2026/);
	});

	it('shows dates and decisions only when asked, and never their other fields', () => {
		const page = makePage(from, { ...choices, dates: true, decisions: ['d1'] });
		expect(page.stops[0].day).toBe('2026-12-30');
		expect(page.decisions).toEqual([{ title: 'T', decision: 'D', reasoning: 'R' }]);
	});

	it('leaves out a stop its owner has not seen yet', () => {
		expect(makePage(from, { ...choices, stops: [] }).stops).toEqual([]);
	});
});

describe('linksIn', () => {
	it('takes only web links', () => {
		expect(linksIn('[x](javascript:alert(1)) and [f](/files/1)')).toEqual([]);
	});
});

describe('what a reader ticked', () => {
	const stop = (title: string, steps: string[]) => ({
		...makePage(from, choices).stops[0],
		title,
		steps
	});
	it('stays with the words when the page changes', () => {
		const [a, b] = readerKeys({ stops: [stop('One', ['x', 'x']), stop('Two', ['x'])] });
		expect(new Set([a.key, ...a.steps, b.key, ...b.steps]).size).toBe(5);
		const later = readerKeys({ stops: [stop('New', []), stop('Two', ['y', 'x'])] })[1];
		expect(later.key).toBe(b.key);
		expect(later.steps[1]).toBe(b.steps[0]);
	});
	it('of a choice, only the choice is ticked', () => {
		const parts = [
			part({ kind: 'CHOICE', title: 'Sleep' }),
			part({ level: 2, title: 'Tent' }),
			part({ title: 'Eat' })
		];
		const page = makePage(
			{ ...from, stops: [{ ...from.stops[0], parts }] },
			{ ...choices, stops: [{ id: 'a', on: true, steps: true, note: null }] }
		);
		expect([0, 1, 2].map((i) => isOption(page.stops[0], i))).toEqual([false, true, false]);
		const [keys] = readerKeys(page);
		expect(keys.ticks).toEqual([keys.steps[0], keys.steps[2]]);
		const { lines } = linesOfPage(page, []);
		expect(lines.slice(0, 4).map((l) => `${l.level} ${l.kind}`)).toEqual([
			'0 STEP',
			'1 CHOICE',
			'2 STEP',
			'1 STEP'
		]);
	});
	it('is read only if it looks right', () => {
		expect(readTicks(['ab1', 'ab1.2'])).toEqual(['ab1', 'ab1.2']);
		expect(readTicks(['<b>'])).toEqual([]);
		expect(readTicks(null)).toEqual([]);
	});
});

describe('isOurName', () => {
	it('knows the name however it is dressed up', () => {
		for (const name of [
			'Sketchroad',
			' THE sketchroad Team ',
			'S.k.e.t.c.h.r.o.a.d',
			'Skëtchröad',
			'Sketch Road',
			'Sketchroad ✓'
		])
			expect(isOurName(name), name).toBe(true);
	});
	it('leaves other names alone', () => {
		for (const name of ['Sketchy Ann', 'Ann', 'Road', 'Ann from Sketchroad', '名前'])
			expect(isOurName(name), name).toBe(false);
	});
});
