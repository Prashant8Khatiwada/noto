import { describe, expect, it } from 'vitest';
import { hashed, locate } from './marks.js';
import {
	BLIND,
	patienceFor,
	progress,
	raceOf,
	ReadingClock,
	spent,
	ticking
} from './reading-clock.js';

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
	it('counts all of a silence when they are back at once', () => {
		const c = clock();
		c.pass(180);
		expect(c.paused).toBe(true);
		c.pass(10);
		c.sign();
		expect(c.paused).toBe(false);
		expect(c.take()).toBe(180);
	});
	it('counts what the screen takes when it comes late, or never', () => {
		for (const how of ['sign', 'close'] as const) {
			const c = clock();
			c.pass(180);
			c.pass(60);
			c[how]();
			expect(c.take()).toBe(90);
		}
	});
	it('does the same for a talk that ended before it paused', () => {
		const c = clock();
		c.pass(170);
		expect(c.paused).toBe(false);
		c.sign();
		expect(c.take()).toBe(90);
	});
	it('counts a short look at something else, not a long one', () => {
		const c = clock();
		c.leave();
		c.pass(25);
		c.sign();
		expect(c.take()).toBe(25);
		expect(c.missed).toBeNull();
		c.leave();
		c.pass(400);
		c.sign();
		expect(c.take()).toBe(0);
		expect(c.missed).toEqual({ why: 'away', all: 400, counted: 0 });
	});
	it('believes who says how much they read', () => {
		const c = clock();
		c.pass(180);
		c.pass(240);
		c.sign();
		expect(c.missed).toEqual({ why: 'quiet', all: 420, counted: 90 });
		expect(c.claim(0.5)).toBe(120);
		expect(c.take()).toBe(210);
		expect(c.claim(1)).toBe(0);
	});
	it('doesn’t ask about hours', () => {
		const c = clock();
		c.leave();
		c.pass(4000);
		c.sign();
		expect(c.missed).toBeNull();
	});
	it('stands still when stopped by hand, whatever they do', () => {
		const c = clock();
		c.pass(30);
		c.hold();
		c.pass(500);
		c.sign();
		c.leave();
		c.pass(500);
		c.goOn();
		c.pass(10);
		c.sign();
		expect(c.take()).toBe(40);
		expect(c.missed).toBeNull();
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
	it('trusts a silence on a page it can’t look into, until it pauses', () => {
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
	it('forgets what was only looking around', () => {
		const c = clock();
		c.pass(60);
		c.leave();
		c.drop();
		c.pass(20);
		c.sign();
		expect(c.take()).toBe(20);
	});
	it('says who wins, both ways alike', () => {
		expect([0, 19, 45, 130].map(raceOf)).toEqual([
			'on pace',
			'on pace',
			'40 sec ahead',
			'2 min ahead'
		]);
		expect([-19, -45, -130].map(raceOf)).toEqual(['on pace', '40 sec behind', '2 min behind']);
	});
	it('runs', () => {
		expect([0, 65, 3729].map(ticking)).toEqual(['0:00', '1:05', '1:02:09']);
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
