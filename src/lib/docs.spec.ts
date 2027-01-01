import { describe, expect, it } from 'vitest';
import {
	isReading,
	beginning,
	contentsOf,
	isLong,
	looksLikeDocument,
	MAX_DOC,
	countWords,
	minutesFor,
	readingWords,
	weigh,
	outlineOf,
	placesOf,
	splitDocument,
	withoutContents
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
	it('leaves out the contents its author wrote', () => {
		const body = '## 1. Lists\n\na\n\n## 2. Tuples\n\nb\n\n### More on `sets`\n\nc';
		const linked =
			'- [Lists](#1-lists)\n- [Tuples](https://a.example/x#t)\n  - [More on sets](#more-on-sets)';
		const left = withoutContents(`Hello\n\n## Contents\n\n${linked}\n\n${body}`);
		expect(left.replace(/\n{3,}/g, '\n\n')).toBe(`Hello\n\n${body}`);
		expect(
			withoutContents(`**Table of contents**\n\n1. Lists\n2. Tuples\n3. More on sets\n\n${body}`)
		).toBe(body);
		// a list of other things, one in code, and a text with too few headings stay
		for (const same of [
			`- Lists\n- Milk\n- Bread\n\n${body}`,
			`\`\`\`\n${linked}\n\`\`\`\n\n${body}`,
			'- One\n- Two\n- Three\n\n## One\n\n## Two'
		])
			expect(withoutContents(same)).toBe(same);
	});
	it('takes lines in bold for headings when there are no others', () => {
		const text = '**First:**\n\na **b** c\n\n**Second**\n\n**Third**\n\nd';
		expect(outlineOf(text).map((h) => h.title)).toEqual(['First', 'Second', 'Third']);
		expect(outlineOf(`${text}\n\n## A\n\n## B\n\n## C`)).toHaveLength(3);
		expect(outlineOf('**One**\n\ntext')).toEqual([]);
	});
	it('tells how long it takes', () => {
		expect(minutesFor(countWords('a'), 220)).toBe(1);
		expect(minutesFor(countWords('a '.repeat(2200)), 220)).toBe(10);
		expect(minutesFor(2200, 110)).toBe(20);
		expect(countWords('| a | b2 |\n| --- | --- |\n\n## सूची - ok')).toBe(4);
	});
	it('counts code, tables and pictures as what they take', () => {
		const file = '/files/0123abcd-0123-4abc-8def-0123456789ab';
		expect(weigh('## One two\n\nthree `four` [five six](https://a.example/b)')).toEqual([2, 4]);
		expect(weigh('- a\n- b c')).toEqual([3]);
		expect(weigh('```js\nlet a = 1;\n```')).toEqual([6]);
		expect(weigh('| a | b |\n| --- | --- |\n| c d | e |')).toEqual([7.5]);
		// 12 seconds, then 11, never under 3; at 220 words a minute
		const seconds = (n: number) => (n * 220) / 60;
		expect(weigh(`![its words](${file})`)).toEqual([seconds(12)]);
		const many = weigh(Array(12).fill(`![](${file})`).join('\n\n'));
		expect(many[1]).toBe(seconds(11));
		expect(many.at(-1)).toBe(seconds(3));
		// a sign in a line
		expect(weigh(`a ![](${file} "24x24") b`)).toEqual([2]);
	});
	it('takes longer with code and pictures in it, and not with its contents', () => {
		const file = '/files/0123abcd-0123-4abc-8def-0123456789ab';
		const mixed = `${'word '.repeat(1000)}\n\n\`\`\`\n${'code '.repeat(300)}\n\`\`\`${`\n\n![](${file})`.repeat(4)}`;
		expect(minutesFor(countWords(mixed), 220)).toBe(6);
		expect(minutesFor(readingWords(mixed), 220)).toBe(8);
		const body = '## Lists\n\na\n\n## Tuples\n\nb\n\n## Sets\n\nc';
		expect(readingWords(`- Lists\n- Tuples\n- Sets\n\n${body}`)).toBe(6);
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
		const longest = page.repeat(Math.floor(MAX_DOC / page.length));
		contentsOf(longest);
		readingWords(longest);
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
