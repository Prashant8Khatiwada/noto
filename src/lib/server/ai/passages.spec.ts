import { describe, expect, it } from 'vitest';
import { choosePassages, numbered, type Passage } from './passages.js';

const p = (
	kind: Passage['source']['kind'],
	text: string,
	day = 1,
	open = kind === 'todo' || kind === 'question'
): Passage => ({
	source: { kind, title: text, href: '/' },
	label: kind,
	text,
	at: new Date(2026, 0, day),
	open
});
const texts = (all: Passage[], q: string) => choosePassages(all, q).map((x) => x.text);

describe('notes that go along with a question', () => {
	it('puts what matches first, rare words before common ones', () => {
		const all = [
			p('note', 'flat near the park'),
			p('note', 'flat with a garden'),
			p('note', 'the deposit for the flat is two months'),
			p('note', 'milk')
		];
		expect(texts(all, 'What was the deposit for the flat?')[0]).toContain('deposit');
		expect(texts(all, 'What was the deposit for the flat?').at(-1)).toBe('milk');
	});
	it('finds a kind of thing by name', () => {
		const all = [p('note', 'x', 9), p('decision', 'Stay with Postgres', 1), p('todo', 'y', 8)];
		expect(texts(all, 'What have I decided?')[0]).toBe('Stay with Postgres');
	});
	it('falls back to the newest', () => {
		expect(texts([p('note', 'old', 1), p('note', 'new', 5)], 'what happened lately')).toEqual([
			'new',
			'old'
		]);
	});
	it('stays within a size', () => {
		const all = Array.from({ length: 400 }, (_, i) => p('note', `flat ${i} ${'a'.repeat(3000)}`));
		const sent = numbered(choosePassages(all, 'flat'));
		expect(sent.text.length).toBeLessThan(33_000);
		expect(sent.sources[0].n).toBe(1);
	});
});
