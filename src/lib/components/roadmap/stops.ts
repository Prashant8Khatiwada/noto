import { ticks, type RoadNode } from '#lib/outline.js';
import type { RoadPage } from '#lib/published.js';
import type { Stop } from '#lib/roadmap.js';
import { dateToDay } from '#lib/utils/day.js';

/** A stop as it's drawn; what can be ticked in it are the steps. */
export const stageStop = (s: RoadNode, place: number): Stop => ({
	id: s.id,
	body: s.title,
	day: s.item?.day ? dateToDay(s.item.day) : null,
	done: s.done,
	steps: s.children.filter(ticks).map((c) => ({ id: c.id, done: c.done })),
	place,
	closed: null,
	label: s.label,
	icon: s.icon
});

/** A published road as it's drawn, before anyone walked it. */
export const pageStops = (page: Pick<RoadPage, 'stops'>): Stop[] =>
	page.stops.map((s, place) => ({
		id: String(place),
		body: s.title,
		label: s.phase,
		icon: s.icon,
		day: s.day,
		done: false,
		steps: [],
		place,
		closed: null
	}));
