// The roadmap: a project's to-dos as stops on one winding road that ends at the
// project itself. This file is the order of the stops and the shape of the road.
import type { Day } from '#lib/utils/day.js';

export type Stop = {
	id: string;
	body: string;
	day: Day | null;
	done: boolean;
	steps: { id: string; done: boolean }[];
	/** when it was written / finished, for the order */
	written: number;
	closed: number | null;
};

/**
 * The road as walked: what's done (in the order it was done), then what has a
 * day, then the rest in the order it was written.
 */
export function inOrder<T extends Stop>(stops: T[]): T[] {
	return stops.toSorted((a, b) => {
		if (a.done !== b.done) return a.done ? -1 : 1;
		if (a.done) return (a.closed ?? a.written) - (b.closed ?? b.written);
		if (a.day !== b.day) return !a.day ? 1 : !b.day ? -1 : a.day < b.day ? -1 : 1;
		return a.written - b.written;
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
type Piece =
	| { kind: 'line'; from: Point; to: Point; length: number }
	| { kind: 'turn'; from: Point; c: Point; r: number; a0: number; a1: number; length: number };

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

const ROW = 212;
const TOP = 64;
const TURN = 44;
const EDGE = 14;

/** Lays `count` stops along a road that winds down a page `width` wide. */
export function layRoad(count: number, width: number): Road {
	const pieces: Piece[] = [];
	let length = 0;
	let pen: Point = { x: 0, y: 0 };
	const line = (to: Point) => {
		const l = Math.hypot(to.x - pen.x, to.y - pen.y);
		if (l < 0.01) return;
		pieces.push({ kind: 'line', from: pen, to, length: l });
		length += l;
		pen = to;
	};
	const turn = (c: Point, a0: number, a1: number) => {
		pieces.push({ kind: 'turn', from: pen, c, r: TURN, a0, a1, length: (TURN * Math.PI) / 2 });
		length += (TURN * Math.PI) / 2;
		pen = { x: c.x + TURN * Math.cos(a1), y: c.y + TURN * Math.sin(a1) };
	};

	const stops: Road['stops'] = [];
	const upright = width < 560;
	const columns = upright ? 1 : Math.max(2, Math.min(6, Math.floor(width / 200)));
	const column = width / columns;
	let height: number;

	if (upright) {
		pen = { x: 24, y: 8 };
		for (let i = 0; i < count; i++) {
			line({ x: 24, y: 48 + i * 108 });
			stops.push({ ...pen, at: length });
		}
		height = 48 + count * 108;
	} else {
		pen = { x: EDGE, y: TOP };
		const half = Math.PI / 2;
		for (let i = 0; i < count; i++) {
			const row = Math.floor(i / columns);
			const right = row % 2 === 0; // this row runs to the right
			const y = TOP + row * ROW;
			if (i && i % columns === 0) {
				// the row above ran the other way: turn down at its end, and back
				const x = right ? EDGE : width - EDGE;
				const inside = right ? x + TURN : x - TURN;
				line({ x: inside, y: y - ROW });
				turn({ x: inside, y: y - ROW + TURN }, -half, right ? -Math.PI : 0);
				line({ x, y: y - TURN });
				turn({ x: inside, y: y - TURN }, right ? Math.PI : 0, half);
			}
			const c = i % columns;
			line({ x: column * ((right ? c : columns - 1 - c) + 0.5), y });
			stops.push({ ...pen, at: length });
		}
		height = TOP + (Math.ceil(count / columns) - 1) * ROW + 120;
	}

	const end = (p: Piece): Point =>
		p.kind === 'line' ? p.to : { x: p.c.x + p.r * Math.cos(p.a1), y: p.c.y + p.r * Math.sin(p.a1) };
	const n = (v: number) => Math.round(v * 10) / 10;
	const start = pieces[0]?.from ?? pen;
	const d =
		`M${n(start.x)} ${n(start.y)}` +
		pieces
			.map((p) => {
				const e = end(p);
				return p.kind === 'line'
					? `L${n(e.x)} ${n(e.y)}`
					: `A${p.r} ${p.r} 0 0 ${p.a1 > p.a0 ? 1 : 0} ${n(e.x)} ${n(e.y)}`;
			})
			.join('');

	function pointAt(at: number): Point {
		let left = Math.max(0, Math.min(at, length));
		for (const p of pieces) {
			if (left <= p.length) {
				const t = left / p.length;
				if (p.kind === 'line')
					return {
						x: p.from.x + (p.to.x - p.from.x) * t,
						y: p.from.y + (p.to.y - p.from.y) * t
					};
				const a = p.a0 + (p.a1 - p.a0) * t;
				return { x: p.c.x + p.r * Math.cos(a), y: p.c.y + p.r * Math.sin(a) };
			}
			left -= p.length;
		}
		return pieces.length ? end(pieces[pieces.length - 1]) : start;
	}

	return { d, length, height, column, upright, stops, pointAt };
}

/** Where on the road a progress of e.g. 2.4 stops is. */
export function lengthAt(road: Road, reached: number): number {
	const whole = Math.floor(reached);
	const from = whole > 0 ? (road.stops[whole - 1]?.at ?? road.length) : 0;
	const to = road.stops[whole]?.at ?? road.length;
	return from + (to - from) * (reached - whole);
}

/** Contour lines round a stop: one more for every step in it, a little uneven like real ones. */
export function contours(id: string, steps: number, at: Point): string[] {
	let seed = 0;
	for (const c of id) seed = (seed * 31 + c.charCodeAt(0)) % 9973;
	const wave = (a: number) =>
		0.1 * Math.sin(2 * a + seed) +
		0.07 * Math.sin(3 * a + seed * 1.7) +
		0.04 * Math.sin(5 * a + seed);
	return Array.from({ length: Math.min(steps, 7) }, (_, i) => {
		const r = 30 + i * 13;
		const points = Array.from({ length: 40 }, (_, k) => {
			const a = (k / 40) * Math.PI * 2;
			const rr = r * (1 + wave(a) * (1 + i * 0.12));
			return `${(at.x + rr * 1.25 * Math.cos(a)).toFixed(1)} ${(at.y + rr * 0.85 * Math.sin(a)).toFixed(1)}`;
		});
		return `M${points.join('L')}Z`;
	});
}
