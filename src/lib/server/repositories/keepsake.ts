import { countRoad, everyNode, ticks, type RoadNode } from '#lib/outline.js';
import { db } from '#lib/server/db/client.js';
import { ownRoad } from '#lib/server/repositories/roadmaps.js';
import { dateToDay, dayToDate, todayIn, type Day } from '#lib/utils/day.js';

// What's on the picture of a finished road (see picture/keepsake.ts).

/** So many photos at most; a longer road has them on its first stops. */
const PHOTOS = 12;
const PICTURE = /!\[[^\]]*\]\(\/files\/([0-9a-f-]{36})[^)]*\)/i;

/** When everything at a stop was done; null if nobody wrote it down. */
export function reachedAt(stage: RoadNode): Date | null {
	const times = everyNode([stage]).flatMap((n) => n.item?.closedAt?.getTime() ?? []);
	return times.length ? new Date(Math.max(...times)) : null;
}

const long = (day: Day, year = true) =>
	dayToDate(day).toLocaleDateString('en', {
		month: 'long',
		day: 'numeric',
		...(year && { year: 'numeric' }),
		timeZone: 'UTC'
	});

/** A finished road with its days and photos; null if it isn't finished, or not theirs. */
export async function keepsakeOf(userId: string, id: string, timeZone: string) {
	const road = await ownRoad(userId, id);
	if (!road?.stages.length || !road.stages.every((s) => s.done)) return null;
	const { createdAt } = await db.roadmap.findUniqueOrThrow({
		where: { id },
		select: { createdAt: true }
	});

	// a photo from a reply on the way says more than one that was on the page before
	const items = road.stages.flatMap((s) => everyNode([s]).flatMap((n) => n.item?.id ?? []));
	const replies = await db.item.findMany({
		where: { userId, type: 'NOTE', parentId: { in: items }, body: { contains: '](/files/' } },
		orderBy: { createdAt: 'desc' },
		select: { parentId: true, body: true }
	});
	const photoOf = (stage: RoadNode) => {
		const nodes = everyNode([stage]);
		const own = new Set(nodes.flatMap((n) => n.item?.id ?? []));
		const texts = [
			...replies.filter((r) => r.parentId && own.has(r.parentId)).map((r) => r.body),
			...nodes.map((n) => n.note)
		];
		return texts.map((t) => PICTURE.exec(t)?.[1]).find(Boolean) ?? null;
	};
	const wanted = road.stages.map(photoOf);
	const there = new Set(
		(
			await db.attachment.findMany({
				where: {
					userId,
					id: { in: wanted.filter((x) => x !== null) },
					mime: { startsWith: 'image/' }
				},
				select: { id: true }
			})
		).map((a) => a.id)
	);
	let room = PHOTOS;

	const days = road.stages.map((s) => {
		const at = reachedAt(s);
		return at && todayIn(timeZone, at);
	});
	const last =
		days
			.filter((d) => d !== null)
			.toSorted()
			.at(-1) ?? dateToDay(createdAt);
	const first = [todayIn(timeZone, createdAt), ...days.filter((d) => d !== null)].toSorted()[0];
	const steps = road.stages.map((s) => countRoad([s]).total);
	const total = road.stages.reduce((n, s) => n + s.children.filter(ticks).length, 0);
	const n = road.stages.length;
	const plural = (x: number, one: string) => `${x} ${one}${x === 1 ? '' : 's'}`;
	return {
		title: road.title,
		when:
			first === last
				? long(last)
				: `${long(first, first.slice(0, 4) !== last.slice(0, 4))} – ${long(last)}`,
		count: [plural(n, 'stop'), total && plural(total, 'step')].filter(Boolean).join(', '),
		stops: road.stages.map((s, i) => {
			const file = wanted[i];
			return {
				title: s.title,
				day: days[i] ? long(days[i], days[i].slice(0, 4) !== last.slice(0, 4)) : '',
				steps: s.children.some(ticks) ? steps[i] : 0,
				file: file && there.has(file) && room-- > 0 ? file : null
			};
		})
	};
}
export type KeepsakeRoad = NonNullable<Awaited<ReturnType<typeof keepsakeOf>>>;
