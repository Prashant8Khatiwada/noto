import { describe, expect, it } from 'vitest';
import {
	blockEnd,
	countRoad,
	fit,
	namesStop,
	nextOnRoad,
	parseOutline,
	readRoad,
	reword,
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
	kind: 'STEP',
	title: id,
	url: '',
	note: '',
	label: '',
	icon: '',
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
	it('what was dropped is not on the road', () => {
		const road = readRoad([
			row('a'),
			row('b', 'a', { status: 'DROPPED' }),
			row('c', null, { status: 'DROPPED' })
		]);
		expect(road.map((s) => [s.id, s.children.length])).toEqual([['a', 0]]);
	});
});

describe('what is in a stop', () => {
	const link = { ...row('l', 'a'), kind: 'LINK' as const, url: 'https://x.io' };
	const choice = { ...row('c', 'a'), kind: 'CHOICE' as const };
	it('nobody waits for a link', () => {
		const road = readRoad([row('a'), link, row('b', 'a', null, true)]);
		expect(road[0].done).toBe(true);
		expect(countRoad(road)).toEqual({ done: 1, total: 1 });
		// only links: the stop is ticked by itself
		expect(countRoad(readRoad([row('a'), link]))).toEqual({ done: 0, total: 1 });
	});
	it('of a choice one is enough', () => {
		const rows = [row('a'), choice, row('x', 'c'), row('y', 'c')];
		const change = tick(readRoad(rows), 'x', true);
		expect(change?.nodes.map((n) => n.id + n.done).join(' ')).toBe('xtrue yfalse ctrue atrue');
		const after = rows.map((r) => ({ ...r, done: r.id !== 'y' }));
		expect(readRoad(after)[0].done).toBe(true);
		expect(countRoad(readRoad(after))).toEqual({ done: 1, total: 1 });
		const back = tick(readRoad(after), 'x', false);
		expect(back?.nodes.every((n) => !n.done)).toBe(true);
	});
	it('a finished stop does not say which one it was', () => {
		const road = readRoad([row('a', null, { status: 'DONE' }), choice, row('x', 'c')]);
		expect(road[0].children[0].done).toBe(true);
		expect(road[0].children[0].children[0].done).toBe(false);
		const open = readRoad([row('a'), choice, row('x', 'c')]);
		expect(tick(open, 'a', true)?.nodes.map((n) => n.id + n.done)).toEqual(['ctrue', 'atrue']);
		expect(
			readRoad([row('a', null, null, true), { ...choice, done: true }, row('x', 'c')])[0].done
		).toBe(true);
	});
	it('goes into one reference note', () => {
		expect(stageNote(readRoad([row('a'), link])[0])).toBe('# a +roadmap\n\n## l\nhttps://x.io');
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

it('a renamed line renames its to-do and keeps the rest of it', () => {
	const was = { label: 'Week 1', title: 'Read', url: '' };
	const now = { ...was, title: 'Read it all' };
	expect(reword('Week 1: Read', was, now)).toBe('Week 1: Read it all');
	expect(reword('Week 1 — Read https://a.io +ai\nmore', was, now)).toBe(
		'Week 1 — Read it all https://a.io +ai\nmore'
	);
	expect(reword('Week 1 — Read +ai', was, { ...now, label: '' })).toBe('Read it all +ai');
	expect(
		reword('Read +ai\nmore', { ...was, label: '' }, { ...was, label: '', url: 'https://b.io' })
	).toBe('Read +ai https://b.io\nmore');
});

describe('the next line on the road', () => {
	const next = (rows: NodeRow[]) => {
		const n = nextOnRoad(readRoad(rows));
		return n && [n.stop.id, n.step.id];
	};
	it('is the first small thing still to do, not the whole stop', () => {
		const rows = [row('a', null, null, true), row('b'), row('c', 'b', null, true), row('d', 'b')];
		expect(next(rows)).toEqual(['b', 'd']);
		expect(next([...rows, row('e', 'd')])).toEqual(['b', 'e']);
	});
	it('is the stop when only links are under it, and a choice as a whole', () => {
		expect(next([row('a'), { ...row('b', 'a'), kind: 'LINK' }])).toEqual(['a', 'a']);
		expect(next([row('a'), { ...row('b', 'a'), kind: 'CHOICE' }, row('c', 'b')])).toEqual([
			'a',
			'b'
		]);
	});
	it('ends with the road', () => {
		expect(next([row('a', null, null, true)])).toBeNull();
	});
	it('knows a stop by its name, with or without its label', () => {
		const stages = readRoad([{ ...row('Python backend'), label: 'Month 1' }]);
		expect(namesStop(stages, 'Python backend')).toBe(true);
		expect(namesStop(stages, 'Month 1: Python backend')).toBe(true);
		expect(namesStop(stages, 'Python')).toBe(false);
	});
});
