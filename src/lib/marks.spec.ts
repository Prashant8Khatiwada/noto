import { describe, expect, it } from 'vitest';
import { hashed, locate } from './marks.js';
import { BLIND, patienceFor, progress, ReadingClock, spent } from './reading-clock.js';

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
	const patience = { fair: 90, ask: 180 };
	const clock = () => new ReadingClock(patience);
	it('counts while there are signs of someone', () => {
		const c = clock();
		for (let i = 0; i < 4; i++) {
			c.pass(80);
			c.sign();
		}
		expect(c.take()).toBe(320);
		expect(c.take()).toBe(0);
	});
	it('counts all of a silence when the answer comes at once', () => {
		const c = clock();
		c.pass(180);
		expect(c.asking).toBe(true);
		c.pass(10);
		c.sign();
		expect(c.asking).toBe(false);
		expect(c.take()).toBe(180);
	});
	it('counts what the screen takes when it comes late, or never', () => {
		for (const how of ['sign', 'leave'] as const) {
			const c = clock();
			c.pass(180);
			c.pass(60);
			c[how]();
			expect(c.take()).toBe(90);
		}
	});
	it('does the same for a talk that ended before it asked', () => {
		const c = clock();
		c.pass(170);
		expect(c.asking).toBe(false);
		c.sign();
		expect(c.take()).toBe(90);
	});
	it('never shows more than will stay', () => {
		const c = clock();
		c.pass(170);
		expect(c.running).toBe(90);
		c.sign();
		expect(c.running).toBe(90);
	});
	it('is patient with a full screen, within reason', () => {
		expect(patienceFor(80)).toEqual({ fair: 120, ask: 200 });
		expect(patienceFor(5)).toEqual({ fair: 45, ask: 120 });
		expect(patienceFor(900)).toEqual({ fair: 180, ask: 240 });
	});
	it('trusts a silence on a page it can’t look into, until it asks', () => {
		const c = new ReadingClock(BLIND);
		c.pass(500);
		c.sign();
		expect(c.take()).toBe(500);
		c.pass(600);
		c.pass(60);
		c.sign();
		expect(c.take()).toBe(180);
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
