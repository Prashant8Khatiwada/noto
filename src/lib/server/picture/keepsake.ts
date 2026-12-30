import { COLOURS, NAME } from '#lib/brand.js';
import { ring, shaky, stopName } from '#lib/roadmap.js';
import { widthOf, wrap, writable, write } from './letters.js';

// A road walked to its end, as one picture to keep: everything in ink, the day each stop
// was reached, and a photo from there if there is one. As long as the road is.

export type Keepsake = {
	title: string;
	/** under the title: "March 3 – December 24, 2026" */
	when: string;
	stops: {
		title: string;
		/** the day it was reached, as it's written there; '' leaves it out */
		day: string;
		steps: number;
		/** a data address of a square picture */
		photo: string | null;
	}[];
	/** at the bottom: "7 stops, 23 steps" */
	count: string;
};

const W = 1200;
const EDGE = 80;
const { ink: INK, pencil: BLUE, paper: PAPER, road: ROAD } = COLOURS;
const PENCIL = '#64708a';
const PHOTO = 190;

export function drawKeepsake(k: Keepsake): string {
	const out: string[] = [];
	const say = (text: string, w: Parameters<typeof write>[1]) => out.push(write(text, w));

	say('Walked to the end', { x: EDGE, y: 112, size: 36, color: BLUE });
	const title = writable(k.title);
	const room = W - EDGE * 2;
	const hand = { size: widthOf(title, { size: 84, bold: true }) <= room ? 84 : 62, bold: true };
	const lines = wrap(title, room, 3, hand);
	lines.forEach((l, i) =>
		say(l, { ...hand, x: EDGE, y: 122 + hand.size + i * (hand.size + 6), color: INK })
	);
	let y = 122 + lines.length * (hand.size + 6);
	if (k.when) {
		y += 44;
		say(k.when, { x: EDGE, y, size: 31, color: PENCIL });
	}

	// rows, one to the right, the next to the left; the last place is the flag's
	const slots = k.stops.length + 1;
	const columns = slots <= 4 ? slots : slots === 5 || slots === 6 || slots === 9 ? 3 : 4;
	const column = room / columns;
	const beside = Math.min(column - 24, 340);
	const words = k.stops.map((s, i) => {
		const { phase, title } = stopName(s.title);
		const name = writable(title) || writable(phase) || `Stop ${i + 1}`;
		return wrap(name, beside, 3, { size: 28 });
	});
	const at: { x: number; y: number; row: number }[] = [];
	let top = y + 110;
	for (let row = 0; row * columns < slots; row++) {
		let deep = 0;
		for (let c = 0; c < columns && row * columns + c < slots; c++) {
			const i = row * columns + c;
			at.push({
				x: EDGE + column * ((row % 2 ? columns - 1 - c : c) + 0.5),
				y: top + shaky(i + 40) * 14,
				row
			});
			const s = k.stops[i];
			if (!s) deep = Math.max(deep, 130);
			else
				deep = Math.max(
					deep,
					62 + (s.day ? 32 : 0) + words[i].length * 33 + (s.photo ? PHOTO + 66 : 0)
				);
		}
		top += deep + 90;
	}
	const height = Math.round(top - 90 + 150);

	/** from place i to the next one */
	const between = (i: number) => {
		const [q, p] = [at[i], at[i + 1]];
		if (q.row !== p.row) {
			const round = (q.row % 2 ? -1 : 1) * Math.min(230, column);
			return { q, p, a: { x: q.x + round, y: q.y }, b: { x: p.x + round, y: p.y } };
		}
		const mid = (q.x + p.x) / 2;
		return { q, p, a: { x: mid, y: q.y }, b: { x: mid, y: p.y } };
	};
	const path = k.stops.map((_, i) => {
		const { q, p, a, b } = between(i);
		return `${i ? '' : `M${q.x} ${q.y}`}C${a.x} ${a.y} ${b.x} ${b.y} ${p.x} ${p.y}`;
	});
	out.push(`<path d="${path.join('')}" stroke="${INK}" stroke-width="5.5" />`);

	k.stops.forEach((s, i) => {
		const p = at[i];
		const next = at[i + 1];
		// its steps, on the way on from it
		if (next.row === p.row) {
			const n = Math.min(7, s.steps);
			for (let j = 0; j < n; j++) {
				const u = 0.5 + ((j - (n - 1) / 2) * 15) / Math.abs(next.x - p.x || 1);
				const x = p.x + (next.x - p.x) * u;
				if (Math.min(Math.abs(x - p.x), Math.abs(next.x - x)) < 48) continue;
				const line = p.y + (next.y - p.y) * u * u * (3 - 2 * u);
				const lean = shaky(i * 9 + j) * 3;
				out.push(
					`<path d="M${x + lean} ${line - 13}L${x - lean} ${line + 13}" stroke="${INK}" stroke-width="3.6" />`
				);
			}
		}
		out.push(
			`<g transform="translate(${p.x} ${p.y})" stroke="${INK}"><circle r="35" fill="${PAPER}" stroke="none" /><path d="${ring(i * 7 + 3, 34)}" stroke-width="4.5" /><path d="M${-16 + shaky(i) * 2} 2L-4 ${14 + shaky(i + 5) * 2}L${22 + shaky(i + 9) * 4} -22" stroke-width="5.5" stroke-linejoin="round" /></g>`
		);
		let under = p.y + 74;
		if (s.day) {
			say(s.day, { x: p.x, y: under, size: 26, color: BLUE, from: 'middle' });
			under += 34;
		}
		for (const l of words[i]) {
			say(l, { x: p.x, y: under, size: 28, color: INK, from: 'middle' });
			under += 33;
		}
		if (s.photo) {
			const lean = shaky(i + 13) * 4;
			out.push(
				`<g transform="translate(${p.x} ${under + PHOTO / 2 + 6}) rotate(${lean})"><rect x="${-PHOTO / 2 - 12}" y="${-PHOTO / 2 - 10}" width="${PHOTO + 24}" height="${PHOTO + 44}" fill="#0f172a" fill-opacity="0.1" transform="translate(3 5)" /><rect x="${-PHOTO / 2 - 12}" y="${-PHOTO / 2 - 12}" width="${PHOTO + 24}" height="${PHOTO + 44}" fill="#fff" stroke="#cbd5e1" stroke-width="1.5" /><image x="${-PHOTO / 2}" y="${-PHOTO / 2}" width="${PHOTO}" height="${PHOTO}" href="${s.photo}" /></g>`
			);
		}
	});

	const flag = at[slots - 1];
	out.push(
		`<g transform="translate(${flag.x - 20} ${flag.y - 88}) scale(1.95)" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"><path d="M10.5 47C10 33 9.6 18 10.4 4" /><path d="M10.6 5.5C17 2.5 22 9 28 7.4C32 6.4 35 5.6 38.5 6.6C36 10.5 34.6 13 34.8 15.4C35 18.4 37 20.6 38.8 23.4C33 24.6 29 22.6 24 24.2C19 25.8 15 23.4 10.3 25" fill="${ROAD}" /><path d="M4 47.4C8 45.8 13 48.4 18 46.6" /></g>`
	);
	say('Got there', { x: flag.x, y: flag.y + 52, size: 34, bold: true, color: INK, from: 'middle' });

	say(k.count, { x: EDGE, y: height - 54, size: 27, color: PENCIL });
	say(NAME, { x: W - EDGE, y: height - 54, size: 31, bold: true, color: INK, from: 'end' });
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" fill="none" stroke-linecap="round"><rect width="${W}" height="${height}" fill="${PAPER}" />${out.join('')}</svg>`;
}
