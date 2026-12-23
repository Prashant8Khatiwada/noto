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
	written: i.createdAt.getTime(),
	closed: i.closedAt?.getTime() ?? null
});
