// A road somebody draws on the front page, before they have an account. It stays in this
// tab, so it can be waiting in the editor once they've made one.
import { z } from 'zod';
import { newPart, newStop, type DraftStop } from './road-draft.js';
import { MAX_STOPS } from './schemas/roadmap.js';

const words = (most: number) => z.string().max(most).default('');
const schema = z.object({
	goal: z.string().max(120),
	stops: z
		.array(
			z.object({
				title: words(200),
				label: words(40),
				icon: words(40),
				note: words(10_000),
				parts: z
					.array(
						z.object({
							level: z.union([z.literal(1), z.literal(2)]),
							kind: z.enum(['STEP', 'QUESTION', 'CHOICE', 'LINK']),
							title: words(200),
							url: words(2000),
							note: words(10_000)
						})
					)
					.max(100)
			})
		)
		.min(1)
		.max(MAX_STOPS)
});
export type TriedRoad = z.infer<typeof schema>;

const KEY = 'noto:tried-road';

export function triedRoad(): TriedRoad | null {
	try {
		return schema.safeParse(JSON.parse(sessionStorage.getItem(KEY) ?? '')).data ?? null;
	} catch {
		return null;
	}
}
export function keepTried(road: TriedRoad) {
	try {
		sessionStorage.setItem(KEY, JSON.stringify(road));
	} catch {
		// private windows can refuse; then the road is drawn again
	}
}
export function forgetTried() {
	try {
		sessionStorage.removeItem(KEY);
	} catch {
		// nothing kept
	}
}

/** As new stops, so nothing of the page they came from is shared with the editor. */
export const triedStops = (road: TriedRoad): DraftStop[] =>
	road.stops.map((s) => newStop({ ...s, parts: s.parts.map((p) => newPart(p)) }));
