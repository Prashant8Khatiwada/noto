import { expect, it } from 'vitest';
import { dotsIn, smallPhoto } from './photo.js';

const bytes = (hex: string) => new Uint8Array(Buffer.from(hex.replaceAll(' ', ''), 'hex'));
const ascii = (s: string) => Buffer.from(s, 'latin1').toString('hex');
const png = (w: string, h: string) => bytes(`89504e470d0a1a0a 0000000d ${ascii('IHDR')} ${w} ${h}`);

it('knows how big a picture is before unpacking it', () => {
	expect(dotsIn(png('00000190', '0000012c'))).toBe(400 * 300);
	expect(dotsIn(bytes(`${ascii('GIF89a')} 9001 2c01`))).toBe(400 * 300);
	// a table (C4) comes before the size (C2)
	expect(dotsIn(bytes('ffd8 ffc4 0004 0000 ffc2 0011 08 012c 0190 03'))).toBe(400 * 300);
	const webp = (kind: string, rest: string) =>
		bytes(`${ascii('RIFF')} 00000000 ${ascii('WEBP')} ${ascii(kind)} 00000000 ${rest}`);
	expect(dotsIn(webp('VP8X', '00000000 8f0100 2b0100'))).toBe(400 * 300);
	expect(dotsIn(webp('VP8 ', '000000 9d012a 9001 2c01'))).toBe(400 * 300);
	expect(dotsIn(webp('VP8L', '2f 8fc14a00'))).toBe(400 * 300);
});

it('says nothing about what it cannot read', () => {
	for (const data of ['', 'ffd8', 'ffd8 ffe0 0000', '89504e47', ascii('broken')])
		expect(dotsIn(bytes(data))).toBeNull();
});

it('leaves a picture packed that would fill the memory', async () => {
	expect(await smallPhoto(png('00007530', '00007530'), 'image/png')).toBeNull();
});
