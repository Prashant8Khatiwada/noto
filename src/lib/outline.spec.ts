import { describe, expect, it } from 'vitest';
import {
	blockEnd,
	countRoad,
	fit,
	parseOutline,
	readRoad,
	stageNote,
	tick,
	type LinkedItem,
	type NodeRow
} from './outline.js';

const levels = (text: string) => parseOutline(text).map((l) => `${l.level} ${l.title}`);
const row = (
	id: string,
	parentId: string | null = null,
	item: Partial<LinkedItem> | null = null,
	done = false
): NodeRow => ({
	id,
	parentId,
	title: id,
	note: '',
	done,
	item: item && { id: `i-${id}`, type: 'TODO', status: 'OPEN', ...item }
});

describe('a pasted list', () => {
	it('reads indents, bullets, numbers and boxes', () => {
		expect(levels('Arrays\n\t- Two pointers\n\t\t1. Valid Palindrome\nTrees\n  * [ ] BFS')).toEqual(
			['0 Arrays', '1 Two pointers', '2 Valid Palindrome', '0 Trees', '1 BFS']
		);
	});
	it('puts lists under the heading above them', () => {
		expect(levels('# Backend\n## HTTP\n- Verbs\n  - GET\n---\n## SQL\n- Joins')).toEqual([
			'0 Backend',
			'1 HTTP',
			'2 Verbs',
			'2 GET',
			'1 SQL',
			'2 Joins'
		]);
	});
});

it('levels never skip one', () => {
	expect(fit([{ level: 2 }, { level: 2 }, { level: 0 }, { level: 2 }]).map((l) => l.level)).toEqual(
		[0, 1, 0, 1]
	);
	expect(blockEnd([{ level: 0 }, { level: 1 }, { level: 2 }, { level: 0 }], 0)).toBe(3);
});

describe('done', () => {
	it('comes from below', () => {
		const road = readRoad([row('a'), row('b', 'a', null, true), row('c', 'a')]);
		expect(road[0].done).toBe(false);
		expect(countRoad(road)).toEqual({ done: 1, total: 2 });
	});
	it('follows the to-do in the project', () => {
		expect(readRoad([row('a', null, { status: 'OPEN' }, true)])[0].done).toBe(false);
		const whole = readRoad([row('a', null, { status: 'DONE' }), row('b', 'a', {}), row('c', 'b')]);
		expect(whole[0].children[0].children[0].done).toBe(true);
	});
	it('a dropped to-do leaves the line on its own', () => {
		expect(readRoad([row('a', null, { status: 'DROPPED' }, true)])[0].done).toBe(true);
	});
});

describe('ticking', () => {
	it('the last topic finishes the stage and its to-do', () => {
		const road = readRoad([
			row('a', null, {}),
			row('b', 'a', { status: 'DONE' }),
			row('c', 'a', {})
		]);
		expect(tick(road, 'c', true)?.items).toEqual([
			{ id: 'i-c', done: true },
			{ id: 'i-a', done: true }
		]);
	});
	it('unticking one in a finished stage keeps the others', () => {
		const road = readRoad([row('a', null, { status: 'DONE' }), row('b', 'a', {}), row('c', 'a')]);
		const change = tick(road, 'c', false);
		expect(change?.nodes).toEqual([
			{ id: 'b', done: true },
			{ id: 'c', done: false },
			{ id: 'a', done: false }
		]);
		expect(change?.items).toEqual([
			{ id: 'i-b', done: true },
			{ id: 'i-a', done: false }
		]);
	});
	it('never answers a question', () => {
		const road = readRoad([row('a', null, {}), row('b', 'a', { type: 'LOOP' }), row('c', 'a')]);
		const change = tick(road, 'a', true);
		expect(change?.items).toEqual([]);
		expect(change?.nodes.find((n) => n.id === 'b')?.done).toBe(false);
	});
	it('knows nothing of other lines', () => {
		expect(tick(readRoad([row('a')]), 'x', true)).toBeNull();
	});
});

it('one note for what a stage explains', () => {
	const [stage] = readRoad([row('HTTP'), { ...row('Verbs', 'HTTP'), note: 'https://mdn.io' }]);
	expect(stageNote(stage)).toBe('# HTTP +roadmap\n\n## Verbs\nhttps://mdn.io');
	expect(stageNote(readRoad([row('HTTP')])[0])).toBe('');
});
