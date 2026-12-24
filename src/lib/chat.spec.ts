import { describe, expect, it } from 'vitest';
import { cite, transcript, withoutMarks, type Source } from './chat.js';

const given: Source[] = [1, 2, 3].map((n) => ({
	n,
	kind: 'note',
	title: `Note ${n}`,
	href: `/${n}`
}));

describe('sources of an answer', () => {
	it('are numbered in the order they are used, once each', () => {
		const r = cite('First [n3]. Then [n1, n3].', given);
		expect(r.text).toBe('First [1]. Then [2, 1].');
		expect(r.sources.map((s) => [s.n, s.title])).toEqual([
			[1, 'Note 3'],
			[2, 'Note 1']
		]);
	});
	it('that were never given are dropped, and code is left alone', () => {
		const r = cite('Made up [n9]. `a[0]` and [a link](https://x.y).', given);
		expect(r.text).toBe('Made up. `a[0]` and [a link](https://x.y).');
		expect(r.sources).toEqual([]);
	});
	it('do not flicker while the answer comes in', () => {
		expect(withoutMarks('Yes [n1] and [n')).toBe('Yes and');
		expect(withoutMarks('Yes [n12, n')).toBe('Yes');
		expect(withoutMarks('Yes [')).toBe('Yes');
	});
});

it('a chat reads as a conversation', () => {
	expect(
		transcript([
			{ role: 'user', text: 'Hi' },
			{ role: 'assistant', text: 'Hello' }
		])
	).toBe('You: Hi\n\nAI: Hello');
});
