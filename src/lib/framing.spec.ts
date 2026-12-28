import { describe, expect, it } from 'vitest';
import { frameUrl, mayFrame } from './framing.js';

const us = 'https://sketchroad.com';
const csp = (v: string | string[]) => mayFrame({ 'content-security-policy': v }, us);

describe('sites inside the reader', () => {
	it('goes by what the site says', () => {
		expect(mayFrame({}, us)).toBe(true);
		expect(mayFrame({ 'x-frame-options': 'DENY' }, us)).toBe(false);
		expect(mayFrame({ 'x-frame-options': 'sameorigin' }, us)).toBe(false);
		expect(csp("default-src 'self'")).toBe(true);
		expect(csp("default-src 'self'; frame-ancestors 'self' github.com")).toBe(false);
		expect(csp("frame-ancestors 'none'")).toBe(false);
		expect(csp('frame-ancestors')).toBe(false);
		expect(csp('frame-ancestors *')).toBe(true);
		expect(csp(`frame-ancestors 'self' ${us}`)).toBe(true);
		expect(csp(['frame-ancestors *', "frame-ancestors 'self'"])).toBe(false);
	});
	it('listens to the newer header first', () => {
		expect(
			mayFrame({ 'x-frame-options': 'DENY', 'content-security-policy': 'frame-ancestors *' }, us)
		).toBe(true);
	});
	it('shows a video by its own page', () => {
		const shown = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
		expect(frameUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=4')).toBe(shown);
		expect(frameUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(shown);
		expect(frameUrl('https://docs.python.org/3/')).toBe('https://docs.python.org/3/');
	});
});
