import { toPng } from './png.js';

// Someone's own photo, made small and square before it's put into a drawing. One at a
// time: phone photos are big once they're unpacked.

/** How a JPEG has to be turned, 1–8 as cameras write it (EXIF orientation). 1 if it doesn't say. */
export function turnOf(jpeg: Uint8Array): number {
	const v = new DataView(jpeg.buffer, jpeg.byteOffset, jpeg.byteLength);
	if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return 1;
	for (let at = 2; at + 4 <= v.byteLength;) {
		const marker = v.getUint16(at);
		// the picture itself starts here
		if (marker >> 8 !== 0xff || marker === 0xffda) return 1;
		const start = at + 4;
		const end = at + 2 + v.getUint16(at + 2);
		// "Exif\0\0", then a small TIFF file
		if (
			marker === 0xffe1 &&
			end <= v.byteLength &&
			end >= start + 14 &&
			v.getUint32(start) === 0x45786966
		) {
			const tiff = start + 6;
			const little = v.getUint16(tiff) === 0x4949;
			const list = tiff + v.getUint32(tiff + 4, little);
			if (list + 2 > end) return 1;
			const n = v.getUint16(list, little);
			for (let i = 0; i < n; i++) {
				const tag = list + 2 + i * 12;
				if (tag + 12 > end) return 1;
				if (v.getUint16(tag, little) === 0x0112) {
					const turn = v.getUint16(tag + 8, little);
					return turn >= 1 && turn <= 8 ? turn : 1;
				}
			}
			return 1;
		}
		at = end;
	}
	return 1;
}

const S = 400;
// to the way it was seen, in a square
const TURNS = [
	'',
	`translate(${S} 0) scale(-1 1)`,
	`translate(${S} ${S}) rotate(180)`,
	`translate(0 ${S}) scale(1 -1)`,
	'rotate(90) scale(1 -1)',
	`translate(${S} 0) rotate(90)`,
	`translate(${S} ${S}) rotate(90) scale(-1 1)`,
	`translate(0 ${S}) rotate(-90)`
];

/** As a small square PNG in a data address; null if it can't be read. */
export async function smallPhoto(data: Uint8Array, mime: string): Promise<string | null> {
	const src = `data:${mime};base64,${Buffer.from(data).toString('base64')}`;
	const turn = mime === 'image/jpeg' ? TURNS[turnOf(data) - 1] : '';
	try {
		const png = await toPng(
			`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="#e2e8f0" /><g transform="${turn}"><image width="${S}" height="${S}" preserveAspectRatio="xMidYMid slice" href="${src}" /></g></svg>`
		);
		return `data:image/png;base64,${Buffer.from(png).toString('base64')}`;
	} catch {
		return null;
	}
}
