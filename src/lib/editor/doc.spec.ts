import { describe, expect, it } from 'vitest';
import { docToText, textToDoc } from './doc.js';

const round = (t: string) => docToText(textToDoc(t));

describe('editor text', () => {
	it('keeps Sketchroad syntax through a round trip', () => {
		for (const t of [
			'Buy milk',
			'[ ] Renew passport @fri #move +urgent',
			'? Does the lease allow pets',
			'# Trip plan\n- book hotel\n- pack',
			'1. one\n2. two',
			'> a quote\n> more',
			'```js\nconst a = 1;\n\nlet b;\n```',
			'---',
			'**bold** and *italic* and `code`',
			'[a link](https://example.com) and https://example.com/x',
			'![plan.png](/files/0b6f2d61-3a5c-4f0e-9a1d-2b3c4d5e6f70) Floor plan',
			'First\n\nSecond',
			'~~old~~ and ***both***',
			'\\*not italic\\*',
			'`` a`b ``',
			'````md\n```js\n1\n```\n````',
			'| a | b |\n|---|---|\n| **1** | x \\| y |'
		])
			expect(round(t)).toBe(t);
	});

	it('reads a table as one, and writes it back', () => {
		const t = '| Way | Time |\n|:---|---:|\n| `a\\|b` |  |';
		expect(textToDoc(t).content?.map((n) => n.type)).toEqual(['table']);
		expect(round(t)).toBe(t);
	});
	it('keeps ticks', () => {
		expect(round('- [x] a\n- [ ] b')).toBe('[x] a\n[ ] b');
	});
	it('writes to-do steps as indented lines', () => {
		expect(round('[ ] Pack @fri\n  plates\n  glasses\nNext')).toBe(
			'[ ] Pack @fri\n  plates\n  glasses\nNext'
		);
		expect(round('[] Pack\n  - plates')).toBe('[ ] Pack\n  plates');
	});

	it('makes to-do lines into checkboxes', () => {
		const doc = textToDoc('[ ] a\n[ ] b');
		expect(doc.content?.[0].type).toBe('taskList');
		expect(doc.content?.[0].content).toHaveLength(2);
	});

	it('an empty text is one empty paragraph', () => {
		expect(textToDoc('')).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
		expect(docToText(textToDoc(''))).toBe('');
	});

	it('moves spaces outside marks', () => {
		expect(
			docToText({
				type: 'doc',
				content: [
					{
						type: 'paragraph',
						content: [
							{ type: 'text', text: 'a ' },
							{ type: 'text', text: 'bold ', marks: [{ type: 'bold' }] },
							{ type: 'text', text: 'b' }
						]
					}
				]
			})
		).toBe('a **bold** b');
	});

	it('keeps ticks on to-dos and steps', () => {
		for (const t of ['[x] rice\n[ ] tea', '[ ] Pack\n  [x] socks\n  shoes'])
			expect(docToText(textToDoc(t))).toBe(t);
	});
});

it.each(['- a\n  - b\n    - c\n  - d\n- e', '1. a\n  - b\n2. c', '- a\n  1. b\n  2. c'])(
	'keeps lists in lists: %j',
	(text) => expect(docToText(textToDoc(text))).toBe(text)
);
