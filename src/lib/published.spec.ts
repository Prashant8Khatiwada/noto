import { describe, expect, it } from 'vitest';
import { linksIn, makePage, type Choices } from './published.js';

const from = {
	stops: [
		{
			id: 'a',
			body: 'Week 1: Read [the guide](https://a.example/g) +ai\nsalary: secret',
			day: '2026-12-30',
			steps: ['Chapter one +ai', 'Chapter two']
		},
		{ id: 'b', body: 'Quit my job', day: null, steps: [] },
		{ id: 'c', body: 'https://www.b.example/x/', day: null, steps: [] }
	],
	notes: [
		{ id: 'n1', body: '# Good sites +resources\nhttps://c.example' },
		{ id: 'n2', body: 'Private thought' }
	],
	decisions: [{ id: 'd1', title: 'T', decision: 'D', reasoning: 'R', context: 'private' }]
};
const choices: Choices = {
	title: 'My way',
	author: 'Ann',
	intro: '',
	dates: false,
	stops: [
		{ id: 'a', on: true, steps: true, note: 'Start here' },
		{ id: 'b', on: false, steps: true, note: 'written, then left out' },
		{ id: 'c', on: true, steps: false, note: '' }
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
				day: null,
				note: 'Start here',
				steps: ['Chapter one', 'Chapter two'],
				links: [{ label: 'the guide', url: 'https://a.example/g' }]
			},
			{
				phase: '',
				title: 'b.example/x',
				day: null,
				note: '',
				steps: [],
				links: [{ label: 'b.example/x', url: 'https://www.b.example/x/' }]
			}
		]);
		expect(page.notes).toEqual(['# Good sites\nhttps://c.example']);
		expect(JSON.stringify(page)).not.toMatch(/secret|Quit|left out|Private|private|2026/);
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
