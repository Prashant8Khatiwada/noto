import { describe, expect, it } from 'vitest';
import { autoBox, dateOptions, enterAction, findTrigger, matchCommands } from './editor.js';

describe('findTrigger', () => {
	it('finds #, @ and / at the caret', () => {
		expect(findTrigger('Book van #mo')).toEqual({ kind: 'project', query: 'mo', start: 10 });
		expect(findTrigger('Call @to')).toEqual({ kind: 'date', query: 'to', start: 6 });
		expect(findTrigger('first\n/he')).toEqual({ kind: 'command', query: 'he', start: 6 });
		expect(findTrigger('/')).toEqual({ kind: 'command', query: '', start: 0 });
	});
	it('ignores them mid-word and inside code', () => {
		expect(findTrigger('email me@ex')).toBeNull();
		expect(findTrigger('and/or')).toBeNull();
		expect(findTrigger('```\n#x')).toBeNull();
	});
});

describe('menus', () => {
	it('filters commands', () => {
		expect(matchCommands('code').map((c) => c.key)).toEqual(['code']);
		expect(matchCommands('h').map((c) => c.key)).toContain('h2');
	});
	it('offers dates from today (a Monday)', () => {
		const words = dateOptions('2026-12-21', '').map((o) => o.word);
		expect(words).toEqual([
			'today',
			'tomorrow',
			'wed',
			'thu',
			'fri',
			'sat',
			'sun',
			'nextweek',
			'someday'
		]);
		expect(dateOptions('2026-12-21', 'fr').map((o) => o.word)).toEqual(['fri']);
	});
});

describe('enterAction', () => {
	it('saves a plain line', () => {
		expect(enterAction('Buy milk', 8)).toBe('save');
	});
	it('continues lists and ends them on an empty item', () => {
		expect(enterAction('Shopping\n- milk', 15)).toEqual({ insert: '\n- ' });
		expect(enterAction('1. one', 6)).toEqual({ insert: '\n2. ' });
		expect(enterAction('- milk\n- ', 9)).toEqual({ endList: 2 });
	});
	it('writes new lines inside code and under a heading', () => {
		expect(enterAction('```\nlet x', 9)).toBe('newline');
		expect(enterAction('# Plan\nfirst', 13)).toBe('newline');
		expect(enterAction('# Plan\nfirst\n\nnext', 19)).toBe('save');
	});
});

describe('autoBox', () => {
	it('turns [ at the start of a line into a to-do box', () => {
		expect(autoBox('')).toBe(true);
		expect(autoBox('Buy milk\n')).toBe(true);
		expect(autoBox('Buy milk\n  ')).toBe(true);
		expect(autoBox('- ')).toBe(true);
	});
	it('leaves [ alone mid-line and in code', () => {
		expect(autoBox('see ')).toBe(false);
		expect(autoBox('```\n')).toBe(false);
	});
});
