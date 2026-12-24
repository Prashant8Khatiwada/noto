import { create, type Font } from 'fontkit';
import boldFile from './Kalam-Bold.ttf?inline';
import regularFile from './Kalam-Regular.ttf?inline';

// Handwriting as outlines. The letters are put together here, as some scripts (Nepali,
// Hindi) need more than one letter after the other, and this way a line can be measured.

const open = (file: string) => create(Buffer.from(file.split(',')[1], 'base64')) as Font;
const regular = open(regularFile);
const bold = open(boldFile);

export type Hand = { size: number; bold?: boolean };
type Words = Hand & { x: number; y: number; color: string; from?: 'start' | 'middle' | 'end' };

/** What the handwriting can write. A name in a script it doesn't know is left out whole. */
export function writable(text: string): string {
	const known = [...text.replace(/\s+/g, ' ')].map((c) => {
		if (regular.hasGlyphForCodePoint(c.codePointAt(0)!) || /[\u200c\u200d]/.test(c)) return c;
		return /\p{L}/u.test(c) ? null : '';
	});
	return known.includes(null) ? '' : known.join('').replace(/ +/g, ' ').trim();
}

const layout = (text: string, hand: Hand) => {
	const font = hand.bold ? bold : regular;
	return { run: font.layout(text), scale: hand.size / font.unitsPerEm };
};
export function widthOf(text: string, hand: Hand): number {
	const { run, scale } = layout(text, hand);
	return run.advanceWidth * scale;
}

const label = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const r2 = (n: number) => Math.round(n * 100) / 100;

export function write(text: string, w: Words): string {
	const { run, scale } = layout(text, w);
	const shift = { start: 0, middle: 0.5, end: 1 }[w.from ?? 'start'] * run.advanceWidth * scale;
	let at = 0;
	const glyphs = run.glyphs.map((g, i) => {
		const p = run.positions[i];
		const d = g.path.toSVG();
		const out =
			d && `<path transform="translate(${r2(at + p.xOffset)} ${r2(p.yOffset)})" d="${d}" />`;
		at += p.xAdvance;
		return out;
	});
	return `<g aria-label="${label(text)}" fill="${w.color}" transform="translate(${r2(w.x - shift)} ${r2(w.y)}) scale(${scale} ${-scale})">${glyphs.join('')}</g>`;
}

/** Breaks a text into at most `most` lines `room` wide; what doesn't fit ends in "…". */
export function wrap(text: string, room: number, most: number, hand: Hand): string[] {
	const fits = (s: string) => widthOf(s, hand) <= room;
	const lines: string[] = [];
	let words = text.split(' ').filter(Boolean);
	while (words.length && lines.length < most) {
		let n = 0;
		while (n < words.length && fits(words.slice(0, n + 1).join(' '))) n++;
		if (n === words.length) return [...lines, words.join(' ')];
		if (lines.length === most - 1 || !n) {
			// cut between whole letters, with the marks that belong to them
			const letters = [...new Intl.Segmenter().segment(words.join(' '))].map((s) => s.segment);
			const last = lines.length === most - 1;
			let k = letters.length;
			while (k > 1 && !fits(letters.slice(0, k).join('').trim() + (last ? '…' : ''))) k--;
			lines.push(letters.slice(0, k).join('').trim() + (last ? '…' : ''));
			words = letters.slice(k).join('').split(' ').filter(Boolean);
		} else {
			lines.push(words.slice(0, n).join(' '));
			words = words.slice(n);
		}
	}
	return lines;
}
