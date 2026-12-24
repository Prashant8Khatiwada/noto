import { expect, it } from 'vitest';
import { readText } from './read-text.js';

it('reads UTF-8 and UTF-16, and says when something is not text', () => {
	const wide = (s: string) => [...s].flatMap((c) => [c.charCodeAt(0), 0]);
	expect(readText(new TextEncoder().encode('Héllo\r\nyou\n'))).toBe('Héllo\nyou');
	expect(readText(new Uint8Array([0xff, 0xfe, ...wide('Hi é')]))).toBe('Hi é');
	expect(readText(new Uint8Array([0xfe, 0xff, ...wide('Hi').reverse()]))).toBe('iH');
	expect(readText(new Uint8Array([1, 0, 2, 0]))).toBe(null);
});
