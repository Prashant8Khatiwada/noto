import { describe, expect, it } from 'vitest';
import {
	condensed,
	DID,
	grouped,
	isWhat,
	listed,
	nameOf,
	saidOf,
	summed,
	WHAT
} from './activity.js';

describe('nameOf', () => {
	it('takes the first line without its markup', () => {
		expect(nameOf('# Notes on **CSS**\n\nmore')).toBe('Notes on CSS');
		expect(nameOf('\n\n- [the docs](https://x.y/z) say so')).toBe('the docs say so');
		expect(nameOf('Use snake_case')).toBe('Use snake_case');
	});
	it('names what has no words', () => {
		expect(nameOf('![a.png](/files/1)')).toBe('A picture');
		expect(nameOf('![a.png](/files/1)\nThe hall')).toBe('The hall');
		expect(nameOf('  ')).toBe('Untitled');
	});
	it('cuts long lines', () => {
		expect(nameOf('a'.repeat(300))).toHaveLength(140);
	});
});

describe('listed', () => {
	const none = { notes: 0, decisions: 0, todos: 0 };
	it('says what was kept', () => {
		expect(listed({ ...none, road: true, notes: 1, decisions: 2 })).toBe(
			'the roadmap, 1 note and 2 decisions'
		);
		expect(listed({ ...none, todos: 1 })).toBe('1 to-do or question');
		expect(listed(none)).toBeUndefined();
	});
});

describe('a day in order', () => {
	const e = (did: string, title: string, place = 'Git', what = 'todo') => ({
		what,
		did,
		title,
		place
	});
	it('makes one line of ticking on and off, as it ended', () => {
		const day = condensed([
			e('reopened', 'Save'),
			e('created', 'Save'),
			e('done', 'Save'),
			e('ticked', 'Save', 'Git', 'roadmap'),
			e('done', 'Save', 'Python')
		]);
		expect(day.map((d) => [d.did, d.place, d.times])).toEqual([
			['reopened', 'Git', 3],
			['created', 'Git', 1],
			['done', 'Python', 1]
		]);
	});
	it('goes under its project or its kind', () => {
		const day = [e('done', 'a'), e('created', 'b', '', 'note'), e('created', 'c')];
		expect(grouped(day, 'project').map((g) => [g.name, g.entries.length])).toEqual([
			['Git', 2],
			['Not in a project', 1]
		]);
		expect(grouped(day, 'kind').map((g) => g.name)).toEqual(['To-dos', 'Notes']);
	});
	it('is summed up', () => {
		expect(summed([e('done', 'a'), e('ticked', 'b'), e('created', 'c'), e('edited', 'd')])).toBe(
			'2 finished, 1 new, 1 change'
		);
	});
});

it('has words for every kind, and something for unknown ones', () => {
	expect(Object.keys(DID)).toEqual(Object.keys(WHAT));
	expect(saidOf('todo', 'done')).toBe('Finished');
	expect(saidOf('todo', 'x')).toBe('Changed');
	expect(isWhat('note')).toBe(true);
	expect(isWhat('toString')).toBe(false);
});
