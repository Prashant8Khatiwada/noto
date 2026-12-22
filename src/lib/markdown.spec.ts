import { describe, expect, it } from 'vitest';
import { isSimple, parseInline, parseMarkdown } from './markdown.js';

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
