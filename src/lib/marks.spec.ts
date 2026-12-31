import { describe, expect, it } from 'vitest';
import { hashed, locate } from './marks.js';
import { progress, ReadingClock, spent } from './reading-clock.js';

describe('marks', () => {
	const text = 'A list is a list. A tuple is not a list.';
	const mark = { start: 35, quote: 'list', before: 'is not a ' };
	it('are where they were', () => {
		expect(locate(text, mark)).toEqual({ start: 35, end: 39 });
	});
	it('move with the text around them', () => {
		const more = `Something new first. ${text}`;
		expect(locate(more, mark)?.start).toBe(56);
	});
	it('take the nearest when what stood before them changed', () => {
		expect(locate(text.replace('not a', 'never a'), mark)?.start).toBe(37);
	});
	it('are gone with their words', () => {
		expect(locate('Nothing here.', mark)).toBeNull();
	});
	it('know a text by a short name', () => {
		expect(hashed('a')).toBe(hashed('a'));
		expect(hashed('a')).not.toBe(hashed('b'));
		expect(hashed(text)).toMatch(/^[a-z0-9]+$/);
	});
});

describe('reading time', () => {
	it('counts while there are signs of someone', () => {
		const c = new ReadingClock(300);
		for (let i = 0; i < 4; i++) {
			c.pass(200);
			c.sign();
		}
		expect(c.take()).toBe(800);
		expect(c.take()).toBe(0);
	});
	it('asks after a silence, and counts it once answered', () => {
		const c = new ReadingClock(300);
		c.pass(300);
		expect(c.asking).toBe(true);
		c.pass(5000);
		c.yes();
		expect(c.asking).toBe(false);
		expect(c.take()).toBe(300);
	});
	it('counts a minute of a silence nobody explained', () => {
		for (const how of ['sign', 'leave'] as const) {
			const c = new ReadingClock(300);
			c.pass(300);
			c[how]();
			expect(c.take()).toBe(60);
		}
	});
	it('is one thing together with how long the text is', () => {
		expect([0, 20, 250, 3600].map((s) => progress(s, 51))).toEqual([
			'51 min',
			'<1 of 51 min',
			'4 of 51 min',
			'1 h so far'
		]);
		expect([0, 20, 250].map((s) => progress(s))).toEqual(['', '<1 min so far', '4 min so far']);
	});
	it('is said in minutes', () => {
		expect([30, 60, 725, 3600, 3900].map(spent)).toEqual([
			'',
			'1 min',
			'12 min',
			'1 h',
			'1 h 5 min'
		]);
	});
});
