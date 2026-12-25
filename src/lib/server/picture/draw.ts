import { render } from 'svelte/server';
import RoadIcon from '#lib/components/roadmap/RoadIcon.svelte';
import { isOption, type RoadPage } from '#lib/published.js';
import { isRoadIcon } from '#lib/road-icons.js';
import { COLOURS, NAME } from '#lib/brand.js';
import { ring, shaky, stopName } from '#lib/roadmap.js';
import { widthOf, wrap, writable, write } from './letters.js';

// A published roadmap as a picture, for wherever a link to it is shown: the same pencil
// as the page. It's an SVG here; `png.ts` makes the image of it.

export const SIZE = { width: 1200, height: 630 };
const EDGE = 72;
/** more stops than this are counted, not drawn */
const MOST = 5;
const { ink: INK, pencil: BLUE, paper: PAPER, road: ROAD } = COLOURS;
const PENCIL = '#64708a';

export function drawRoad(page: RoadPage): string {
	const { width, height } = SIZE;
	const out: string[] = [];
	const author = writable(page.author);
	out.push(
		write(author ? `A roadmap by ${author}` : 'A roadmap', {
			x: EDGE,
			y: 98,
			size: 32,
			color: BLUE
		})
	);
	const title = writable(page.title);
	const room = width - EDGE * 2;
	const big = widthOf(title, { size: 76, bold: true }) <= room;
	const hand = { size: big ? 76 : 56, bold: true };
	wrap(title, room, 2, hand).forEach((line, i) =>
		out.push(write(line, { ...hand, x: EDGE, y: (big ? 180 : 164) + i * 64, color: INK }))
	);

	const all = page.stops;
	const shown = all.length > MOST ? all.slice(0, MOST - 1) : all;
	const rest = all.length - shown.length;
	const slots = shown.length + (rest ? 1 : 0) + 1; // the last one is the flag's
	const column = (width - EDGE * 2) / slots;
	const at = Array.from({ length: slots }, (_, i) => ({
		x: EDGE + column * (i + 0.5),
		y: 372 + shaky(i + 40) * 20
	}));
	const line = [{ x: EDGE - 30, y: 386 }, ...at.slice(0, -1), { x: at[slots - 1].x - 14, y: 384 }];
	const mid = (i: number) => (line[i].x + line[i + 1].x) / 2;
	const d = line.slice(1).reduce((path, p, i) => {
		const q = line[i];
		return `${path}C${mid(i)} ${q.y} ${mid(i)} ${p.y} ${p.x} ${p.y}`;
	}, `M${line[0].x} ${line[0].y}`);
	out.push(`<path d="${d}" stroke="${PENCIL}" stroke-width="3" stroke-dasharray="17 11 23 12" />`);

	const beside = column - 14;
	shown.forEach((s, i) => {
		const p = at[i];
		const name = stopName(s.title);
		// its steps, as marks on the way there
		const steps = Math.min(5, s.steps.filter((_, k) => !isOption(s, k)).length);
		for (let k = 0; k < steps; k++) {
			const x = (i ? mid(i) : p.x - 62) + (k - (steps - 1) / 2) * 13;
			// where the line is there
			const u = Math.max(0, (x - line[i].x) / (p.x - line[i].x));
			const y = line[i].y + (p.y - line[i].y) * u * u * (3 - 2 * u);
			const lean = shaky(i * 9 + k) * 2;
			// close to a ring there's no room for them
			if (p.x - x > 44)
				out.push(
					`<path d="M${x + lean} ${y - 11}L${x - lean} ${y + 11}" stroke="${PENCIL}" stroke-width="2.6" />`
				);
		}
		const first = i === 0;
		out.push(
			`<g transform="translate(${p.x} ${p.y})"><circle r="33" fill="${PAPER}" /><path d="${ring(i * 7 + 3, 32)}" stroke="${first ? BLUE : INK}" stroke-width="${first ? 4 : 3}"${first ? ` fill="${BLUE}" fill-opacity="0.12"` : ''} /></g>`
		);
		if (isRoadIcon(s.icon ?? '')) {
			const svg = render(RoadIcon, { props: { name: s.icon as never, class: '' } })
				.body.replace(/<!--.*?-->/g, '')
				.replace(/<svg/, `<svg x="${p.x - 15}" y="${p.y - 15}" color="${first ? BLUE : INK}"`)
				.replace(/(\s)width="\d+"/, '$1width="30"')
				.replace(/(\s)height="\d+"/, '$1height="30"');
			out.push(svg);
		} else
			out.push(
				write(String(i + 1), {
					x: p.x,
					y: p.y + 11,
					size: 30,
					color: first ? BLUE : INK,
					from: 'middle'
				})
			);
		const label = writable(s.phase || name.phase);
		if (label)
			out.push(
				write(wrap(label, beside, 1, { size: 24 })[0], {
					x: p.x,
					y: p.y + 72,
					size: 24,
					color: first ? BLUE : PENCIL,
					from: 'middle'
				})
			);
		wrap(writable(name.title), beside, 3, { size: 25 }).forEach((l, k) =>
			out.push(
				write(l, {
					x: p.x,
					y: p.y + (label ? 104 : 76) + k * 29,
					size: 25,
					color: INK,
					from: 'middle'
				})
			)
		);
	});
	if (rest) {
		const p = at[shown.length];
		for (const k of [-1, 0, 1])
			out.push(
				`<g transform="translate(${p.x + k * 27} ${p.y})"><circle r="10" fill="${PAPER}" /><path d="${ring(k + 60, 9)}" stroke="${INK}" stroke-width="2.4" /></g>`
			);
		out.push(
			write(`and ${rest} more`, { x: p.x, y: p.y + 56, size: 25, color: PENCIL, from: 'middle' })
		);
	}
	const flag = at[slots - 1];
	out.push(
		`<g transform="translate(${flag.x - 32} 304) scale(1.72)" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"><path d="M10.5 47C10 33 9.6 18 10.4 4" /><path d="M10.6 5.5C17 2.5 22 9 28 7.4C32 6.4 35 5.6 38.5 6.6C36 10.5 34.6 13 34.8 15.4C35 18.4 37 20.6 38.8 23.4C33 24.6 29 22.6 24 24.2C19 25.8 15 23.4 10.3 25" fill="${ROAD}" /><path d="M4 47.4C8 45.8 13 48.4 18 46.6" /></g>`
	);
	const count = `${all.length} ${all.length === 1 ? 'stop' : 'stops'}`;
	out.push(write(count, { x: EDGE, y: height - 42, size: 26, color: PENCIL }));
	out.push(
		write(NAME, {
			x: width - EDGE,
			y: height - 42,
			size: 30,
			bold: true,
			color: INK,
			from: 'end'
		})
	);
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none" stroke-linecap="round"><rect width="${width}" height="${height}" fill="${PAPER}" />${out.join('')}</svg>`;
}
