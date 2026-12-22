import { describe, expect, it } from 'vitest';
import { codeKey, fenceOf, type CodeEdit } from './code.js';

// applies an edit; "|" marks the caret in input and output
function type(key: string, before: string, shift = false) {
	const start = before.indexOf('|');
	const text = before.replace('|', '');
	const e = codeKey(key, text, start, start, shift);
	if (!e) return null;
	if ('exit' in e) return e;
	const out = text.slice(0, e.from) + e.insert + text.slice(e.to);
	return out.slice(0, e.caret) + '|' + out.slice(e.caret);
}

describe('code block keys', () => {
	it('closes brackets and quotes, caret inside', () => {
		expect(type('{', 'if (a) |')).toBe('if (a) {|}');
		expect(type('(', 'f|')).toBe('f(|)');
		expect(type('"', 'x = |')).toBe('x = "|"');
	});
	it('no pair before a word, or for an apostrophe', () => {
		expect(type('(', '|foo')).toBeNull();
		expect(type("'", 'don|')).toBeNull();
	});
	it('steps over a closer that is already there', () => {
		expect(type(')', 'f(|)')).toBe('f()|');
		expect(type('"', '"a|"')).toBe('"a"|');
		expect(type(')', 'f(|')).toBeNull();
	});
	it('backspace in an empty pair removes both', () => {
		expect(type('Backspace', 'f(|)')).toBe('f|');
		expect(type('Backspace', 'ab|')).toBeNull();
	});
	it('Enter keeps the indent and opens braces', () => {
		expect(type('Enter', '  let a = 1;|')).toBe('  let a = 1;\n  |');
		expect(type('Enter', 'if (a) {|}')).toBe('if (a) {\n  |\n}');
		expect(type('Enter', '  fn() {|}')).toBe('  fn() {\n    |\n  }');
		expect(type('Enter', 'list = [|')).toBe('list = [\n  |');
	});
	it('Enter on two empty lines at the end leaves the block', () => {
		expect(type('Enter', 'a\n\n|')).toEqual({ exit: true, trim: 2 } satisfies CodeEdit);
		expect(type('Enter', 'a\n  \n  |')).toEqual({ exit: true, trim: 6 });
	});
	it('Tab indents, Shift+Tab outdents', () => {
		expect(type('Tab', 'a|')).toBe('a  |');
		expect(type('Tab', '    b|', true)).toBe('  b|');
		const e = codeKey('Tab', 'a\nb\nc', 0, 3);
		expect(e && 'insert' in e && e.insert).toBe('  a\n  b');
	});
	it('reads ``` fences', () => {
		expect(fenceOf('```')).toEqual({ language: null });
		expect(fenceOf('```ts')).toEqual({ language: 'ts' });
		expect(fenceOf('``` x y')).toBeNull();
	});
});
