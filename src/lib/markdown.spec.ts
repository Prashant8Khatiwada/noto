import { describe, expect, it } from 'vitest';
import {
	isSimple,
	linesOf,
	parseInline,
	parseMarkdown,
	looksLikeMarkdown,
	pdfOf,
	videoCard
} from './markdown.js';

describe('inline', () => {
	it('reads bold, italic, code and links', () => {
		expect(parseInline('a **b** *c* _d_ `e` [f](https://x.io) https://y.io/z.')).toEqual([
			{ t: 'text', v: 'a ' },
			{ t: 'b', c: [{ t: 'text', v: 'b' }] },
			{ t: 'text', v: ' ' },
			{ t: 'i', c: [{ t: 'text', v: 'c' }] },
			{ t: 'text', v: ' ' },
			{ t: 'i', c: [{ t: 'text', v: 'd' }] },
			{ t: 'text', v: ' ' },
			{ t: 'code', v: 'e' },
			{ t: 'text', v: ' ' },
			{ t: 'link', href: 'https://x.io', c: [{ t: 'text', v: 'f' }] },
			{ t: 'text', v: ' ' },
			{ t: 'link', href: 'https://y.io/z', c: [{ t: 'text', v: 'https://y.io/z' }] },
			{ t: 'text', v: '.' }
		]);
	});
	it('leaves snake_case and 2 * 3 * 4 alone', () => {
		expect(parseInline('my_var_name and 2 * 3 * 4')).toEqual([
			{ t: 'text', v: 'my_var_name and 2 * 3 * 4' }
		]);
	});
	it('only links http and https', () => {
		expect(parseInline('[x](javascript:alert(1))')).toEqual([
			{ t: 'text', v: '[x](javascript:alert(1))' }
		]);
	});
});

describe('images and files', () => {
	const id = '0b6b3c1e-4f1a-4c2e-9d55-3f0e8a7b1c2d';
	it('shows uploaded images and links to uploaded files', () => {
		expect(parseInline(`![plan](/files/${id}) [doc.pdf](/files/${id})`)).toEqual([
			{ t: 'img', src: `/files/${id}`, alt: 'plan' },
			{ t: 'text', v: ' ' },
			{ t: 'link', href: `/files/${id}`, c: [{ t: 'text', v: 'doc.pdf' }] }
		]);
	});
	it('does not load images from other sites', () => {
		expect(parseInline('![x](https://evil.example/a.png)')).toEqual([
			{ t: 'link', href: 'https://evil.example/a.png', c: [{ t: 'text', v: 'x' }] }
		]);
	});
});

describe('tags', () => {
	it('turns +tags into chips', () => {
		expect(parseInline('pay rent +Money')).toEqual([
			{ t: 'text', v: 'pay rent ' },
			{ t: 'tag', v: 'money' }
		]);
		expect(parseInline('C++ and 1+1')).toEqual([{ t: 'text', v: 'C++ and 1+1' }]);
	});
});

describe('blocks', () => {
	it('reads headings, lists, quotes, code and dividers', () => {
		const md =
			'# Title\nSome text\nmore\n\n- a\n- b\n1. one\n2. two\n> said\n---\n```ts\nlet x = 1;\n```';
		expect(parseMarkdown(md).map((b) => b.t)).toEqual([
			'h',
			'p',
			'ul',
			'ol',
			'quote',
			'hr',
			'code'
		]);
		const code = parseMarkdown(md).at(-1);
		expect(code).toEqual({ t: 'code', lang: 'ts', v: 'let x = 1;' });
	});
	it('a plain line is simple', () => {
		expect(isSimple(parseMarkdown('Buy milk'))).toBe(true);
		expect(isSimple(parseMarkdown('# Buy milk'))).toBe(false);
	});
});

it('knows how deep a list item is', () => {
	const [list] = parseMarkdown('- a\n  - b\n- c');
	expect(list.t === 'ul' && list.levels).toEqual([0, 1, 0]);
});

describe('what AI chats and README files use', () => {
	const words = (t: string) => JSON.stringify(parseInline(t));
	it('reads tables', () => {
		const [t] = parseMarkdown(
			'| Way | Time |\n|:---|---:|\n| Hash `a|b` | O(n) |\n| Sort \\| scan |\nAfter'
		);
		expect(t).toEqual({
			t: 'table',
			align: ['left', 'right'],
			head: [[{ t: 'text', v: 'Way' }], [{ t: 'text', v: 'Time' }]],
			rows: [
				[
					[
						{ t: 'text', v: 'Hash ' },
						{ t: 'code', v: 'a|b' }
					],
					[{ t: 'text', v: 'O(n)' }]
				],
				[[{ t: 'text', v: 'Sort | scan' }], []]
			]
		});
		expect(parseMarkdown('a | b\nplain')[0].t).toBe('p');
	});
	it('reads every kind of fence', () => {
		expect(parseMarkdown('~~~python title="x"\na\n~~~')).toEqual([
			{ t: 'code', lang: 'python', v: 'a' }
		]);
		expect(parseMarkdown('````md\n```js\n1\n```\n````')).toEqual([
			{ t: 'code', lang: 'md', v: '```js\n1\n```' }
		]);
		expect(parseMarkdown('  ```c++\n  a\n    b\n  ```')).toEqual([
			{ t: 'code', lang: 'c++', v: 'a\n  b' }
		]);
	});
	it('reads marks inside a line', () => {
		expect(parseInline('~~old~~')).toEqual([{ t: 's', c: [{ t: 'text', v: 'old' }] }]);
		expect(words('***a***')).toBe('[{"t":"b","c":[{"t":"i","c":[{"t":"text","v":"a"}]}]}]');
		expect(words('__a b__')).toBe('[{"t":"b","c":[{"t":"text","v":"a b"}]}]');
		expect(words('**a *b* c**')).toContain('"t":"i"');
		expect(words('__init__.py my_var_name 2*3*4')).toBe(
			'[{"t":"text","v":"__init__.py my_var_name 2*3*4"}]'
		);
		expect(words('\\*no\\*')).toBe('[{"t":"text","v":"*no*"}]');
		expect(words('`` a`b ``')).toBe('[{"t":"code","v":"a`b"}]');
	});
	it('reads links as people write them', () => {
		const href = (t: string) => parseInline(t).flatMap((n) => (n.t === 'link' ? n.href : []));
		expect(href('[a](https://x.dev/T_(b) "Title")')).toEqual(['https://x.dev/T_(b)']);
		expect(href('<https://x.dev/a>')).toEqual(['https://x.dev/a']);
		expect(href('[a](javascript:alert(1))')).toEqual([]);
	});
	it('tells Markdown from plain text', () => {
		for (const t of ['# A', 'x\n- y', '```js\n1\n```', 'use `x`', '**a** b', '1. a\n2. b'])
			expect(looksLikeMarkdown(t), t).toBe(true);
		for (const t of ['Buy milk', '2 * 3 * 4', 'a - b\nc', '1. only', 'x_y_z', '#tag'])
			expect(looksLikeMarkdown(t), t).toBe(false);
	});
	it('stays quick on odd text', () => {
		const from = performance.now();
		for (const c of ['*', '**a ', '[', '[a](', '`', '~~', '_a', '|', '\\', '<https://', '| a '])
			parseMarkdown(c.repeat(20_000 / c.length));
		expect(performance.now() - from).toBeLessThan(3000);
	});
});

describe('text cut at the width of a terminal', () => {
	it('is put together again, also in the middle of a word', () => {
		const cut = [
			'One call gives them FA eligibi',
			'lity of all students.',
			'',
			'| Query | Notes |',
			'|---|---|',
			'| `id` | One plan each so no p',
			'rogram filter is needed. |',
			'| `status` | `nq` or not (see',
			'below). |',
			'',
			'## Next'
		];
		expect(linesOf(cut.join('\n'))).toEqual([
			'One call gives them FA eligibility of all students.',
			'',
			'| Query | Notes |',
			'|---|---|',
			'| `id` | One plan each so no program filter is needed. |',
			'| `status` | `nq` or not (see below). |',
			'',
			'## Next'
		]);
	});
	it('leaves other texts alone', () => {
		for (const t of [
			'| a | b\n|---|---\n| 1 | 2\nand more',
			'```sh\nls\n| grep a\nb |\n```',
			'A line\nand another one\nthe end'
		])
			expect(linesOf(t)).toEqual(t.split('\n'));
	});
});

it('knows a PDF of our own', () => {
	const id = '0123abcd-0123-4abc-8def-0123456789ab';
	const of = (md: string) => pdfOf(parseInline(md)[0]);
	expect(of(`[Guide.PDF](/files/${id})`)).toBe('Guide.PDF');
	expect(of(`[notes.txt](/files/${id})`)).toBeNull();
	expect(of('[a.pdf](https://a.example/a.pdf)')).toBeNull();
});

it('gives a video a card where it does not break a sentence', () => {
	const url = 'https://youtu.be/dQw4w9WgXcQ';
	const of = (md: string) => {
		const nodes = parseInline(md);
		return videoCard(
			nodes,
			nodes.findIndex((n) => n.t === 'link')
		);
	};
	expect(of(url)).toBe('');
	expect(of(`Watch ${url}`)).toBe('');
	expect(of(`${url} is good`)).toBe('');
	expect(of(`[The talk](${url})`)).toBe('The talk');
	expect(of(`See ${url} first`)).toBeNull();
	expect(of(`See [the talk](${url})`)).toBeNull();
	expect(of('https://example.com')).toBeNull();
});
