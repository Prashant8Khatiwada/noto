import { describe, expect, it } from 'vitest';
import {
	isReading,
	beginning,
	contentsOf,
	isLong,
	looksLikeDocument,
	MAX_DOC,
	minutesToRead,
	placesOf,
	splitDocument
} from './docs.js';
import { parseMarkdown } from './markdown.js';

const para =
	'Lists might contain items of different types, but usually they all have the same type. ';
const page = `# Lists\n\n${para.repeat(12)}\n\n## Slices\n\n\`\`\`python\nx = [1, 2]\n\`\`\`\n\n${para.repeat(20)}`;

describe('long texts', () => {
	it('knows a long one from a short one', () => {
		expect(isLong('Buy milk')).toBe(false);
		expect(isLong(page)).toBe(true);
	});
	it('begins with whole blocks', () => {
		expect(beginning(page)).toBe(`# Lists\n\n${para.repeat(12)}`.trim());
	});
	it('closes a code block it cuts', () => {
		const start = beginning('```js\n' + 'let a = 1;\n'.repeat(400) + '```\nafter');
		expect(parseMarkdown(start)).toHaveLength(1);
		expect(start.length).toBeLessThan(2000);
	});
	it('cuts one endless line', () => {
		expect(beginning('word '.repeat(5000)).length).toBeLessThan(2000);
	});
	it('lists its headings by block', () => {
		expect(contentsOf('# A `b`\n\ntext\n\n### C')).toEqual([
			{ at: 0, level: 1, title: 'A b' },
			{ at: 2, level: 3, title: 'C' }
		]);
	});
	it('finds the heading a link leads to', () => {
		const find = placesOf('## The `for` loop\n\ntext\n\n## Example\n\n## Example\n\n## Über uns');
		expect(find('#the-for-loop')).toBe(0);
		expect(find('#Example')).toBe(2);
		expect(find('#example-1')).toBe(3);
		expect(find('#%C3%BCber-uns')).toBe(4);
		expect(find('#nowhere')).toBeUndefined();
		expect(find('#100%')).toBeUndefined();
	});
	it('tells how long it takes', () => {
		expect(minutesToRead('a')).toBe(1);
		expect(minutesToRead('a '.repeat(2200))).toBe(10);
	});
	it('tells a document from a plan', () => {
		expect(looksLikeDocument(page)).toBe(true);
		const plan = '# Week 1\n- Read chapter one\n- Do ten exercises\n'.repeat(20);
		expect(looksLikeDocument(plan)).toBe(false);
	});
	it('takes the title off', () => {
		expect(splitDocument('## The `for` loop\n\nText')).toEqual({
			title: 'The for loop',
			text: 'Text'
		});
	});
	it('reads the longest one quickly', () => {
		const start = performance.now();
		contentsOf(page.repeat(Math.floor(MAX_DOC / page.length)));
		expect(performance.now() - start).toBeLessThan(1000);
	});
});

it('a long text of sentences is to read, a long list is not', () => {
	const line =
		'This is a whole sentence that goes on for a while, as they do in an article about something. ';
	expect(isReading(`${line.repeat(2)}\n\n`.repeat(10))).toBe(true);
	expect(isReading(`- ${line.repeat(2)}\n`.repeat(10))).toBe(false);
	expect(isReading('Buy milk\n'.repeat(300))).toBe(false);
});
