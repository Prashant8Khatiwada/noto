import { MAX_STOPS, type SaveRoad } from '#lib/schemas/roadmap.js';
import { ownRoads } from '#lib/server/repositories/roadmaps.js';
import { emit } from '#lib/server/repositories/webhooks.js';
import type { Json } from '#lib/server/webhook-delivery.js';
import { db } from '#lib/server/db/client.js';
import type { ItemStatus, ItemType, Prisma } from '#lib/server/generated/prisma/client.js';
import { tagsOf, type ParsedItem } from '#lib/capture/parse.js';
import { inOrder } from '#lib/roadmap.js';
import { dayToDate, type Day } from '#lib/utils/day.js';

type Tx = Prisma.TransactionClient;

const threadLink = { select: { id: true, title: true, slug: true } } as const;
// Children are checklist steps (TO-DOs, ordered) and replies (NOTEs, by time).
// Prisma can select a relation only once, so the row splits them by type.
const childSelect = {
	where: { OR: [{ type: 'NOTE' }, { status: { not: 'DROPPED' } }] },
	orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
	select: { id: true, type: true, body: true, status: true, createdAt: true }
} as const satisfies Prisma.Item$childrenArgs;

/** Everything a list row needs. */
export const itemSelect = {
	id: true,
	stop: true,
	type: true,
	status: true,
	body: true,
	day: true,
	resolution: true,
	closedAt: true,
	createdAt: true,
	thread: threadLink,
	closedByDecision: { select: { id: true, title: true } },
	children: childSelect
} as const satisfies Prisma.ItemSelect;

export type ItemRowData = Prisma.ItemGetPayload<{ select: typeof itemSelect }>;

const touchThreads = (tx: Tx, ids: Iterable<string>) =>
	Promise.all(
		[...new Set(ids)].map((id) =>
			tx.thread.update({ where: { id }, data: { lastActivityAt: new Date() } })
		)
	);

// ---------------------------------------------------------------- capture

export type CaptureResult =
	{ ok: true; count: number; projects: string[]; ids: string[] } | { ok: false; error: string };

/**
 * Saves parsed capture lines. #tags must name one of the user's projects;
 * defaultThreadId (the project page you're on) applies to lines without one.
 * Lines without an @date go on `defaultDay` (today unless you're on another day's page).
 */
/** The first #project in these lines that doesn't exist, if any. */
export async function missingProject(userId: string, items: ParsedItem[]) {
	const slugs = [...new Set(items.flatMap((i) => i.project ?? []))];
	const found = await db.thread.findMany({
		where: { userId, slug: { in: slugs } },
		select: { slug: true }
	});
	return slugs.find((s) => !found.some((t) => t.slug === s)) ?? null;
}

export async function captureItems(
	userId: string,
	items: ParsedItem[],
	today: Day,
	defaultThreadId?: string,
	/** the day page you're on, if not today: lines without an @date go there */
	defaultDay: Day = today
): Promise<CaptureResult> {
	if (items.length === 0) return { ok: false, error: 'Write something first' };
	if (items.length > 100)
		return { ok: false, error: 'That is a lot of lines. Add up to 100 at a time.' };

	const slugs = [...new Set(items.flatMap((i) => (i.project ? [i.project] : [])))];
	const threads = await db.thread.findMany({
		where: {
			userId,
			OR: [{ slug: { in: slugs } }, ...(defaultThreadId ? [{ id: defaultThreadId }] : [])]
		},
		select: { id: true, slug: true, title: true }
	});
	const bySlug = new Map(threads.map((t) => [t.slug, t]));
	const missing = slugs.find((s) => !bySlug.has(s));
	if (missing) return { ok: false, error: `No project called #${missing}` };
	if (defaultThreadId && !threads.some((t) => t.id === defaultThreadId)) {
		return { ok: false, error: 'Project not found' };
	}

	const used = new Map<string, string>(); // id -> title, for the toast
	const created: Json[] = []; // for webhooks
	const ids: string[] = [];
	await db.$transaction(async (tx) => {
		for (const item of items) {
			const thread = item.project
				? bySlug.get(item.project)
				: threads.find((t) => t.id === defaultThreadId);
			const day = item.day === undefined ? defaultDay : item.day;
			const base = {
				userId,
				threadId: thread?.id ?? null,
				day: day ? dayToDate(day) : null
			};
			const createdItem = await tx.item.create({
				data: {
					...base,
					type: item.type,
					status: item.type === 'NOTE' ? null : 'OPEN',
					body: item.body,
					tags: item.tags
				}
			});
			if (item.steps.length) {
				await tx.item.createMany({
					data: item.steps.map((body, position) => ({
						...base,
						parentId: createdItem.id,
						position,
						type: 'TODO' as const,
						status: 'OPEN' as const,
						body
					}))
				});
			}
			if (thread) used.set(thread.id, thread.title);
			ids.push(createdItem.id);
			created.push({
				id: createdItem.id,
				type: item.type,
				body: item.body,
				project: thread?.slug ?? null,
				day: day ?? null,
				tags: item.tags,
				steps: item.steps
			});
		}
		await touchThreads(tx, used.keys());
	});
	await emit(userId, 'item.created', created);
	return { ok: true, count: items.length, projects: [...used.values()], ids };
}

// ---------------------------------------------------------------- changes

async function threadOf(tx: Tx, userId: string, id: string) {
	return tx.item.findFirst({ where: { id, userId }, select: { threadId: true, type: true } });
}

/**
 * Done, dropped or reopened. Notes have no status, so they're left alone. A
 * question is only done with an answer; one that no longer matters is dropped.
 */
export async function setItemStatus(
	userId: string,
	id: string,
	status: ItemStatus,
	resolution: string | null = null
): Promise<'ok' | 'missing' | 'unanswered'> {
	const result = await db.$transaction(async (tx) => {
		const item = await threadOf(tx, userId, id);
		if (!item || item.type === 'NOTE') return 'missing';
		if (item.type === 'LOOP' && status === 'DONE' && !resolution) return 'unanswered';
		const open = status === 'OPEN';
		await tx.item.updateMany({
			where: { id, userId },
			data: {
				status,
				resolution: open ? null : resolution,
				closedAt: open ? null : new Date(),
				...(open && { closedByDecisionId: null })
			}
		});
		if (item.threadId) await touchThreads(tx, [item.threadId]);
		return 'ok';
	});
	if (result === 'ok' && status !== 'OPEN')
		await emit(userId, 'item.closed', [{ id, status, resolution }]);
	return result;
}

/** Changes what a note says. Only notes: to-dos and questions keep their wording. */
export async function updateNote(userId: string, id: string, body: string) {
	return db.$transaction(async (tx) => {
		const note = await threadOf(tx, userId, id);
		if (note?.type !== 'NOTE') return false;
		await tx.item.updateMany({ where: { id, userId }, data: { body, tags: tagsOf(body) } });
		if (note.threadId) await touchThreads(tx, [note.threadId]);
		return true;
	});
}

/** Puts an open item on another day, or on no day (someday). Steps move with it. */
export async function moveItem(userId: string, id: string, day: Day | null) {
	const date = day ? dayToDate(day) : null;
	const [moved] = await db.$transaction([
		db.item.updateMany({ where: { id, userId, parentId: null }, data: { day: date } }),
		db.item.updateMany({ where: { parentId: id, userId }, data: { day: date } })
	]);
	return moved.count > 0;
}

/** Adds a checklist step to a to-do. Only to-dos have steps. */
export async function addStep(userId: string, parentId: string, body: string) {
	return db.$transaction(async (tx) => {
		const parent = await tx.item.findFirst({
			where: { id: parentId, userId, type: 'TODO', parentId: null },
			select: {
				threadId: true,
				day: true,
				_count: { select: { children: { where: { type: 'TODO' } } } }
			}
		});
		if (!parent) return false;
		await tx.item.create({
			data: {
				userId,
				parentId,
				threadId: parent.threadId,
				day: parent.day,
				position: parent._count.children,
				type: 'TODO',
				status: 'OPEN',
				body
			}
		});
		if (parent.threadId) await touchThreads(tx, [parent.threadId]);
		return true;
	});
}

/** A reply under an item: a note that hangs off it, so the story stays together. */
export async function addReply(userId: string, parentId: string, body: string, today: Day) {
	return db.$transaction(async (tx) => {
		const parent = await tx.item.findFirst({
			where: { id: parentId, userId, parentId: null },
			select: { threadId: true }
		});
		if (!parent) return false;
		await tx.item.create({
			data: {
				userId,
				parentId,
				threadId: parent.threadId,
				day: dayToDate(today),
				type: 'NOTE',
				body
			}
		});
		if (parent.threadId) await touchThreads(tx, [parent.threadId]);
		return true;
	});
}

/** Turns a note into a to-do or an open question. */
export async function convertNote(userId: string, id: string, type: 'TODO' | 'LOOP') {
	const { count } = await db.item.updateMany({
		where: { id, userId, type: 'NOTE', parentId: null },
		data: { type, status: 'OPEN' }
	});
	return count > 0;
}

/** Open to-dos and questions in a project, for "this decision settles…". */
export function openInThread(userId: string, threadId: string) {
	return db.item.findMany({
		where: { userId, threadId, ...topLevel, ...unfinished },
		orderBy: { createdAt: 'asc' },
		select: { id: true, type: true, body: true }
	});
}

/** Files an item (and its steps) into a project, or takes it out of one (null). */
export async function fileItem(userId: string, id: string, threadId: string | null) {
	if (threadId && !(await db.thread.count({ where: { id: threadId, userId } }))) return false;
	return db.$transaction(async (tx) => {
		const { count } = await tx.item.updateMany({
			where: { id, userId, parentId: null },
			data: { threadId, stop: null } // a roadmap belongs to its project
		});
		if (!count) return false;
		await tx.item.updateMany({ where: { parentId: id, userId }, data: { threadId } });
		if (threadId) await touchThreads(tx, [threadId]);
		return true;
	});
}

export async function deleteItem(userId: string, id: string) {
	// steps go with it (onDelete: Cascade)
	const { count } = await db.item.deleteMany({ where: { id, userId } });
	return count > 0;
}

// ---------------------------------------------------------------- reads

const topLevel = { parentId: null } as const;
const unfinished = {
	status: 'OPEN',
	type: { in: ['TODO', 'LOOP'] }
} as const satisfies Prisma.ItemWhereInput;

export type OpenFilter = 'ALL' | 'TODO' | 'LOOP';
export type ClosedStatus = 'DONE' | 'DROPPED';

/** Open to-dos and questions, grouped by when they're for. */
export async function openItemsGrouped(
	userId: string,
	today: Day,
	type: OpenFilter,
	threadId?: string | null
) {
	const items = await db.item.findMany({
		where: {
			userId,
			...topLevel,
			...unfinished,
			threadId, // undefined = every project
			...(type !== 'ALL' && { type })
		},
		orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
		take: 500,
		select: itemSelect
	});
	const t = dayToDate(today).getTime();
	return {
		earlier: items.filter((i) => i.day && i.day.getTime() < t),
		today: items.filter((i) => i.day?.getTime() === t),
		later: items.filter((i) => i.day && i.day.getTime() > t),
		someday: items.filter((i) => !i.day)
	};
}

export function closedItems(
	userId: string,
	status: ClosedStatus,
	type: OpenFilter,
	threadId?: string | null
) {
	return db.item.findMany({
		where: {
			userId,
			...topLevel,
			status,
			threadId,
			type: type === 'ALL' ? { in: ['TODO', 'LOOP'] } : type
		},
		orderBy: { closedAt: { sort: 'desc', nulls: 'last' } },
		take: 200,
		select: itemSelect
	});
}

export async function itemCounts(userId: string, type: OpenFilter, threadId?: string | null) {
	const rows = await db.item.groupBy({
		by: ['status'],
		where: {
			userId,
			...topLevel,
			threadId,
			type: type === 'ALL' ? { in: ['TODO', 'LOOP'] } : type
		},
		_count: true
	});
	const n = (s: ItemStatus) => rows.find((r) => r.status === s)?._count ?? 0;
	return { OPEN: n('OPEN'), DONE: n('DONE'), DROPPED: n('DROPPED') };
}

/** Everything written for one day, in the order it was written: the day page. */
export function dayItems(userId: string, day: Day) {
	return db.item.findMany({
		where: { userId, ...topLevel, day: dayToDate(day) },
		orderBy: { createdAt: 'asc' },
		take: 500,
		select: itemSelect
	});
}

/** Open to-dos and questions from before `today`: they roll over until closed or moved. */
export function carriedItems(userId: string, today: Day) {
	return db.item.findMany({
		where: { userId, ...topLevel, ...unfinished, day: { lt: dayToDate(today) } },
		orderBy: [{ day: 'asc' }, { createdAt: 'asc' }],
		take: 200,
		select: itemSelect
	});
}

/** The to-dos on a project's roadmap, open and done. */
export function roadItems(userId: string, threadId: string) {
	return db.item.findMany({
		where: {
			userId,
			threadId,
			...topLevel,
			type: 'TODO',
			status: { in: ['OPEN', 'DONE'] },
			stop: { not: null }
		},
		orderBy: { stop: 'asc' },
		take: MAX_STOPS,
		select: itemSelect
	});
}

/** Every active project that has a roadmap, with its stops in short. */
export async function roads(userId: string) {
	const onRoad = {
		...topLevel,
		type: 'TODO',
		status: { in: ['OPEN', 'DONE'] },
		stop: { not: null }
	} satisfies Prisma.ItemWhereInput;
	const threads = await db.thread.findMany({
		where: { userId, status: { not: 'ARCHIVED' }, items: { some: onRoad } },
		orderBy: [{ pinned: 'desc' }, { lastActivityAt: 'desc' }],
		select: {
			id: true,
			title: true,
			slug: true,
			status: true,
			items: {
				where: onRoad,
				select: { id: true, body: true, status: true, stop: true, closedAt: true }
			}
		}
	});
	return threads.map(({ items, ...t }) => ({
		...t,
		stops: inOrder(
			items.map((i) => ({
				id: i.id,
				body: i.body,
				day: null,
				done: i.status === 'DONE',
				steps: [],
				place: i.stop ?? 0,
				closed: i.closedAt?.getTime() ?? null
			}))
		)
	}));
}

/** The next stop on each roadmap, for Today. */
export async function nextStops(userId: string, limit = 3) {
	const [paths, own] = await Promise.all([roads(userId), ownRoads(userId)]);
	const ids = [
		...paths
			.filter((p) => p.status === 'ACTIVE') // a paused project waits
			.map((p) => p.stops.find((s) => !s.done)?.id),
		// a roadmap that a project was made of: its stages are to-dos too
		...own
			.filter((r) => r.thread?.status === 'ACTIVE')
			.map((r) => r.stages.find((s) => !s.done)?.item)
			.map((i) => (i?.status === 'OPEN' ? i.id : undefined))
	]
		.filter((id) => id !== undefined)
		.slice(0, limit);
	const rows = await db.item.findMany({
		where: { userId, id: { in: ids } },
		select: itemSelect
	});
	return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

/** What a roadmap can be made of: a project's to-dos, and what's in no project. */
export async function roadMaterial(userId: string, threadId: string | null) {
	const pick = { id: true, body: true, stop: true, status: true, closedAt: true } as const;
	const todo = { userId, ...topLevel, type: 'TODO' } as const;
	const [own, loose, questions, notes] = await Promise.all([
		threadId
			? db.item.findMany({
					where: { ...todo, threadId, status: { in: ['OPEN', 'DONE'] } },
					orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
					take: 200,
					select: pick
				})
			: [],
		db.item.findMany({
			where: { ...todo, threadId: null, status: 'OPEN' },
			orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
			take: 200,
			select: pick
		}),
		db.item.count({
			where: { userId, ...topLevel, threadId: null, type: 'LOOP', status: 'OPEN' }
		}),
		db.item.count({ where: { userId, ...topLevel, threadId: null, type: 'NOTE' } })
	]);
	return { own, loose, questions, notes };
}

/**
 * Saves a project's roadmap: these stops, in this order. To-dos from no project
 * move into it, new ones are written, and a to-do left out only leaves the road.
 */
export async function saveRoad(
	userId: string,
	threadId: string,
	{ stops, questions, notes }: Omit<SaveRoad, 'target' | 'title'>
): Promise<boolean> {
	if (!(await db.thread.count({ where: { id: threadId, userId } }))) return false;
	const ids = stops.flatMap((s) => s.id ?? []);
	return db.$transaction(async (tx) => {
		const usable = await tx.item.count({
			where: {
				id: { in: ids },
				userId,
				...topLevel,
				type: 'TODO',
				OR: [{ threadId }, { threadId: null }]
			}
		});
		if (usable !== new Set(ids).size || usable !== ids.length) return false;
		await tx.item.updateMany({ where: { userId, threadId }, data: { stop: null } });
		for (const [stop, s] of stops.entries()) {
			if (s.id) await tx.item.update({ where: { id: s.id }, data: { threadId, stop } });
			else
				await tx.item.create({
					data: {
						userId,
						threadId,
						stop,
						type: 'TODO',
						status: 'OPEN',
						body: s.text,
						tags: tagsOf(s.text)
					}
				});
		}
		await tx.item.updateMany({ where: { userId, parentId: { in: ids } }, data: { threadId } });
		const along = [...(questions ? [{ ...unfinished, type: 'LOOP' as const }] : [])];
		if (along.length || notes) {
			const loose = await tx.item.findMany({
				where: {
					userId,
					threadId: null,
					...topLevel,
					OR: [...along, ...(notes ? [{ type: 'NOTE' as const }] : [])]
				},
				select: { id: true }
			});
			const more = loose.map((i) => i.id);
			await tx.item.updateMany({
				where: { userId, OR: [{ id: { in: more } }, { parentId: { in: more } }] },
				data: { threadId }
			});
		}
		await touchThreads(tx, [threadId]);
		return true;
	});
}

/** Puts one to-do at the end of its project's roadmap, or takes it off. */
export async function setOnRoad(userId: string, id: string, on: boolean): Promise<boolean> {
	const item = await db.item.findFirst({
		where: { id, userId, ...topLevel, type: 'TODO', threadId: { not: null } },
		select: { threadId: true }
	});
	if (!item) return false;
	const last = await db.item.aggregate({
		where: { userId, threadId: item.threadId },
		_max: { stop: true }
	});
	await db.item.update({
		where: { id },
		data: { stop: on ? (last._max.stop ?? -1) + 1 : null }
	});
	return true;
}

export function countOpen(userId: string) {
	return db.item.count({ where: { userId, ...topLevel, ...unfinished } });
}

/**
 * Sticky notes: notes that aren't in any project yet, newest first. They stay
 * here until filed into a project, turned into a to-do, or deleted.
 */
export function stickyNotes(userId: string) {
	return db.item.findMany({
		where: { userId, type: 'NOTE', threadId: null, ...topLevel },
		orderBy: { createdAt: 'desc' },
		take: 200,
		select: { id: true, body: true, color: true, createdAt: true }
	});
}

/** Writes a sticky note, or changes its text or colour. One note, however many lines. */
export async function saveSticky(
	userId: string,
	note: { id: string; text: string; color: string },
	today: Day
): Promise<string | null> {
	let { id } = note;
	if (id) {
		if (!(await updateNote(userId, id, note.text))) return null;
	} else {
		const item: ParsedItem = {
			type: 'NOTE',
			body: note.text,
			project: null,
			day: null,
			steps: [],
			tags: tagsOf(note.text)
		};
		const made = await captureItems(userId, [item], today);
		if (!made.ok) return null;
		id = made.ids[0];
	}
	await db.item.updateMany({ where: { id, userId }, data: { color: note.color } });
	return id;
}

/** Notes, newest first, for Knowledge. */
/** Notes for Knowledge; with a tag, every line carrying it (to-dos and questions too). */
export function listNotes(
	userId: string,
	f: { q?: string; project?: string; links?: boolean; tag?: string }
) {
	const and: Prisma.ItemWhereInput[] = [];
	if (f.q) and.push({ body: { contains: f.q, mode: 'insensitive' } });
	if (f.links) and.push({ body: { contains: 'http' } });
	if (f.tag) and.push({ tags: { has: f.tag } });
	return db.item.findMany({
		where: {
			userId,
			...(!f.tag && { type: 'NOTE' as const }),
			...topLevel,
			...(f.project && { threadId: f.project }),
			AND: and
		},
		orderBy: { createdAt: 'desc' },
		take: 100,
		select: itemSelect
	});
}

/** The user's tags, most used first. */
export async function tagCounts(userId: string) {
	const rows = await db.$queryRaw<{ tag: string; n: bigint }[]>`
		SELECT t.tag, count(*) AS n FROM "Item", unnest(tags) AS t(tag)
		WHERE "userId" = ${userId}::uuid GROUP BY t.tag ORDER BY n DESC, t.tag LIMIT 40`;
	return rows.map((r) => ({ tag: r.tag, count: Number(r.n) }));
}

export function projectNotes(userId: string, threadId: string) {
	return db.item.findMany({
		where: { userId, threadId, type: 'NOTE', ...topLevel },
		orderBy: { createdAt: 'desc' },
		take: 60,
		select: { id: true, body: true }
	});
}

/** A project's notes with a title or a tag: what its Reference list shows. */
export function referenceNotes(userId: string, threadId: string) {
	return db.item.findMany({
		where: {
			userId,
			threadId,
			type: 'NOTE',
			...topLevel,
			OR: [{ body: { startsWith: '#' } }, { tags: { isEmpty: false } }]
		},
		orderBy: { createdAt: 'asc' },
		take: 300,
		select: { id: true, body: true, createdAt: true }
	});
}

/** A to-do and its steps, for suggesting more steps. */
export function todoWithSteps(userId: string, id: string) {
	return db.item.findFirst({
		where: { id, userId, type: 'TODO', ...topLevel },
		select: { body: true, children: { where: { type: 'TODO' }, select: { body: true } } }
	});
}

/** A project's open to-dos and questions, for the side column. */
export function projectOpenItems(userId: string, threadId: string) {
	return db.item.findMany({
		where: { userId, threadId, ...topLevel, ...unfinished },
		orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
		select: itemSelect
	});
}

export type { ItemStatus, ItemType };
