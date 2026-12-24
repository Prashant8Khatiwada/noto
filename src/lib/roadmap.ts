// The roadmap: the to-dos someone put on it, as stops on one path that ends at the
// project itself. This file is the order of the stops and the shape of the path,
// which is drawn as if by hand: never quite straight, but always the same.
import type { Day } from '#lib/utils/day.js';

export type Stop = {
	id: string;
	body: string;
	day: Day | null;
	done: boolean;
	steps: { id: string; done: boolean; name?: string }[];
	/** its place in the plan */
	place: number;
	/** when it was finished */
	closed: number | null;
	/** written by hand above its name: "Day 1" */
	label?: string;
	/** drawn in the ring instead of its number: see road-icons.ts */
	icon?: string;
};

/** The road as walked: what's done, in the order it was done, then the rest as planned. */
export function inOrder<T extends Stop>(stops: T[]): T[] {
	return stops.toSorted((a, b) => {
		if (a.done !== b.done) return a.done ? -1 : 1;
		if (a.done) return (a.closed ?? 0) - (b.closed ?? 0) || a.place - b.place;
		return a.place - b.place;
	});
}

/** "Month 4 — Domain work +ai" → { phase: "Month 4", title: "Domain work" }. */
export function stopName(body: string): { phase: string; title: string } {
	const line = (body.split('\n').find((l) => l.trim()) ?? '')
		.replace(/^#+\s*/, '')
		.replace(/(^|\s)\+[\p{L}\p{N}_-]+/gu, '')
		.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
		.replace(/[*_`]/g, '')
		.trim();
	const m = /^(\p{L}+\s+\d+(?:\s*[-–]\s*\d+)?)\s*[:—–-]\s*(.+)$/u.exec(line);
	return m ? { phase: m[1], title: m[2] } : { phase: '', title: line };
}

/** How far along: whole stops reached plus the part of the next one's steps. */
export function progress(stops: Stop[]): number {
	const here = stops.findIndex((s) => !s.done);
	if (here < 0) return stops.length;
	const steps = stops[here].steps;
	return here + (steps.length ? steps.filter((s) => s.done).length / (steps.length + 1) : 0);
}

type Point = { x: number; y: number };

export type Road = {
	/** SVG path */
	d: string;
	length: number;
	height: number;
	/** room for one stop's words */
	column: number;
	/** stops under each other, words beside them (phones) */
	upright: boolean;
	stops: (Point & { at: number })[];
	pointAt: (length: number) => Point;
};

const ROW = 208;
const TOP = 74;
const EDGE = 14;

/** A steady number from -1 to 1: the hand is unsteady, but always in the same way. */
export const shaky = (n: number) => {
	const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
	return (v - Math.floor(v)) * 2 - 1;
};
const r1 = (v: number) => Math.round(v * 10) / 10;
const toPath = (points: Point[]) =>
	points.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');

/** A point between b and c on a smooth line through a, b, c, d (centripetal Catmull-Rom). */
function between(a: Point, b: Point, c: Point, d: Point, u: number): Point {
	const gap = (p: Point, q: Point) => Math.max(0.01, Math.hypot(p.x - q.x, p.y - q.y) ** 0.5);
	const t1 = gap(a, b);
	const t2 = t1 + gap(b, c);
	const t3 = t2 + gap(c, d);
	const t = t1 + (t2 - t1) * u;
	const mix = (p: Point, q: Point, from: number, to: number): Point => {
		const k = (t - from) / (to - from);
		return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
	};
	const ab = mix(a, b, 0, t1);
	const bc = mix(b, c, t1, t2);
	const cd = mix(c, d, t2, t3);
	return mix(mix(ab, bc, 0, t2), mix(bc, cd, t1, t3), t1, t2);
}

/** Lays `count` stops along a path that wanders down a page `width` wide. */
export function layRoad(count: number, width: number): Road {
	const upright = width < 560;
	const columns = upright ? 1 : Math.max(2, Math.min(6, Math.floor(width / 200)));
	const column = width / columns;

	// what the path goes through: the stops, and the bends at the ends of a row
	const knots: (Point & { stop?: boolean })[] = [];
	if (upright) {
		knots.push({ x: 28, y: 6 });
		for (let i = 0; i < count; i++)
			knots.push({ x: 28 + shaky(i) * 6, y: 96 + i * 108, stop: true });
	} else {
		knots.push({ x: EDGE, y: TOP + 14 });
		for (let i = 0; i < count; i++) {
			const row = Math.floor(i / columns);
			const right = row % 2 === 0; // this row runs to the right
			const y = TOP + row * ROW;
			if (i && i % columns === 0) {
				const x = (inwards: number) => (right ? inwards : width - inwards);
				knots.push(
					{ x: x(38), y: y - ROW + 4 + shaky(i) * 5 },
					{ x: x(EDGE), y: y - ROW + 56 },
					{ x: x(EDGE + 4), y: y - 58 + shaky(i + 3) * 8 },
					{ x: x(40), y: y - 6 }
				);
			}
			const c = i % columns;
			knots.push({
				x: column * ((right ? c : columns - 1 - c) + 0.5) + shaky(i + 40) * 10,
				y: y + shaky(i + 7) * 15,
				stop: true
			});
		}
	}

	const points: Point[] = count ? [knots[0]] : [];
	const lengths = [0];
	const stops: Road['stops'] = [];
	for (let i = 1; count && i < knots.length; i++) {
		const [b, c] = [knots[i - 1], knots[i]];
		const a = knots[i - 2] ?? { x: b.x - (c.x - b.x) / 2, y: b.y - (c.y - b.y) / 2 };
		const d = knots[i + 1] ?? { x: c.x + (c.x - b.x) / 2, y: c.y + (c.y - b.y) / 2 };
		for (let k = 1; k <= 20; k++) {
			const p = k === 20 ? { x: c.x, y: c.y } : between(a, b, c, d, k / 20);
			const last = points[points.length - 1];
			points.push(p);
			lengths.push(lengths[lengths.length - 1] + Math.hypot(p.x - last.x, p.y - last.y));
		}
		if (c.stop) stops.push({ x: c.x, y: c.y, at: lengths[lengths.length - 1] });
	}
	const length = lengths[lengths.length - 1];

	function pointAt(at: number): Point {
		const l = Math.max(0, Math.min(at, length));
		const i = Math.max(
			1,
			lengths.findIndex((v) => v >= l)
		);
		const [p, q] = [points[i - 1], points[i]];
		if (!p || !q) return knots[0];
		const k = (l - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
		return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
	}

	const rows = Math.ceil(count / columns);
	const height = upright ? 60 + count * 108 : TOP + (rows - 1) * ROW + 130;
	return { d: toPath(points), length, height, column, upright, stops, pointAt };
}

/** Where on the road a progress of e.g. 2.4 stops is. */
export function lengthAt(road: Road, reached: number): number {
	const whole = Math.floor(reached);
	const from = whole > 0 ? (road.stops[whole - 1]?.at ?? road.length) : 0;
	const to = road.stops[whole]?.at ?? road.length;
	return from + (to - from) * (reached - whole);
}

/** A circle drawn by hand round 0,0: not quite round, and it overshoots where it began. */
export function ring(seed: number, r: number): string {
	const from = shaky(seed) * Math.PI;
	const turn = Math.PI * (2.18 + shaky(seed + 1) * 0.1);
	return toPath(
		Array.from({ length: 34 }, (_, i) => {
			const k = i / 33;
			const a = from + turn * k;
			const rr = r * (0.96 + 0.09 * k + 0.045 * Math.sin(2 * a + seed));
			return { x: rr * 1.04 * Math.cos(a), y: rr * 0.97 * Math.sin(a) };
		})
	);
}
