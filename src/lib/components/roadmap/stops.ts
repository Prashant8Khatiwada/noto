import { ticks, type RoadNode } from '#lib/outline.js';
import type { Stop } from '#lib/roadmap.js';
import type { ItemRowData } from '#lib/server/repositories/items.js';
import { dateToDay } from '#lib/utils/day.js';

/** A to-do as a stop on the road. */
export const toStop = (i: ItemRowData): Stop => ({
	id: i.id,
	body: i.body,
	day: i.day ? dateToDay(i.day) : null,
	done: i.status === 'DONE',
	steps: i.children
		.filter((c) => c.type === 'TODO')
		.map((c) => ({ id: c.id, done: c.status === 'DONE' })),
	place: i.stop ?? 0,
	closed: i.closedAt?.getTime() ?? null
});

/** A stop of a roadmap that stands on its own; what can be ticked in it are the steps. */
export const stageStop = (s: RoadNode, place: number): Stop => ({
	id: s.id,
	body: s.title,
	day: null,
	done: s.done,
	steps: s.children.filter(ticks).map((c) => ({ id: c.id, done: c.done })),
	place,
	closed: null,
	label: s.label,
	icon: s.icon
});
