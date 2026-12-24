import { describe, expect, it } from 'vitest';
import { drawKeepsake, type Keepsake } from './keepsake.js';
import { turnOf } from './photo.js';

const road = (n: number, more: Partial<Keepsake['stops'][number]> = {}): Keepsake => ({
	title: 'Trek to <Everest>',
	when: 'March 3 – December 24, 2026',
	count: `${n} stops`,
	stops: Array.from({ length: n }, (_, i) => ({
		title: `Stop number ${i + 1}`,
		day: 'March 9',
		steps: 3,
		photo: null,
		...more
	}))
});
const height = (svg: string) => Number(/height="(\d+)"/.exec(svg)?.[1]);

describe('the picture of a finished road', () => {
	it('is as long as the road, and longer with photos', () => {
		const [short, long] = [drawKeepsake(road(3)), drawKeepsake(road(30))];
		expect(height(long)).toBeGreaterThan(height(short) * 2);
		expect(height(drawKeepsake(road(3, { photo: 'data:x' })))).toBeGreaterThan(height(short));
		expect(long.match(/number 30"/g)).toHaveLength(1);
	});
	it('draws no nonsense for any length', () => {
		for (let n = 1; n <= 80; n++)
			expect(drawKeepsake(road(n))).not.toMatch(/NaN|undefined|Infinity/);
	});
	it('escapes the title, and names a stop it can’t write', () => {
		expect(drawKeepsake(road(1))).not.toContain('<Everest>');
		expect(drawKeepsake(road(1, { title: '北京' }))).toContain('aria-label="Stop 1"');
	});
});

describe('which way up a photo is', () => {
	const jpeg = (turn: number, little: boolean) => {
		const b = new DataView(new ArrayBuffer(40));
		b.setUint32(0, 0xffd8ffe1);
		b.setUint16(4, 34);
		b.setUint32(6, 0x45786966);
		b.setUint16(12, little ? 0x4949 : 0x4d4d);
		b.setUint16(14, 42, little);
		b.setUint32(16, 8, little);
		b.setUint16(20, 1, little);
		b.setUint16(22, 0x0112, little);
		b.setUint16(24, 3, little);
		b.setUint32(26, 1, little);
		b.setUint16(30, turn, little);
		return new Uint8Array(b.buffer);
	};
	it('is read from the file, in either byte order', () => {
		expect(turnOf(jpeg(6, true))).toBe(6);
		expect(turnOf(jpeg(8, false))).toBe(8);
		expect(turnOf(jpeg(77, true))).toBe(1);
	});
	it('is upright if the file is something else, or cut off', () => {
		expect(turnOf(new Uint8Array())).toBe(1);
		expect(turnOf(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0]))).toBe(1);
		for (let n = 0; n < 38; n++) expect(turnOf(jpeg(6, true).slice(0, n))).toBe(1);
	});
});
