import { LONG } from '#lib/docs.js';
import {
	ownRoads,
	putOnRoad,
	renameOnRoad,
	stepOnRoad,
	takeOffRoad
} from '#lib/server/repositories/roadmaps.js';
import { record, type Entry } from '#lib/server/repositories/activity.js';
import { forgetGone } from '#lib/server/repositories/marks.js';
import { reviveThread } from '#lib/server/repositories/thread.js';
import { emit } from '#lib/server/repositories/webhooks.js';
import type { Json } from '#lib/server/webhook-delivery.js';
import { db } from '#lib/server/db/client.js';
import type { ItemStatus, ItemType, Prisma } from '#lib/server/generated/prisma/client.js';
import { nameOf } from '#lib/activity.js';
import { tagsOf, type ParsedItem } from '#lib/capture/parse.js';
import { dayToDate, longDayLabel, type Day } from '#lib/utils/day.js';
import { isLocked } from '#lib/server/repositories/quiz.js';

type Tx = Prisma.TransactionClient;
/** what the activity log calls them */
const whatIs = { NOTE: 'note', TODO: 'todo', LOOP: 'question' } as const;
const MANY = { NOTE: 'notes', TODO: 'to-dos', LOOP: 'questions' } as const;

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
	/** set: it's on its project's roadmap */
	nodeId: true,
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

/** The first #project in these lines that doesn't exist, if any. */
export async function missingProject(userId: string, items: ParsedItem[]) {
	const slugs = [...new Set(items.flatMap((i) => i.project ?? []))];
	const found = await db.thread.findMany({
		where: { userId, slug: { in: slugs }, roadOnly: false },
		select: { slug: true }
	});
	return slugs.find((s) => !found.some((t) => t.slug === s)) ?? null;
}

/**
 * Saves parsed capture lines. #tags must name one of the user's projects;
 * defaultThreadId (the project page you're on) applies to lines without one.
 * Lines without an @date go on `defaultDay` (today unless you're on another day's page).
 */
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
			OR: [
				{ slug: { in: slugs }, roadOnly: false },
				...(defaultThreadId ? [{ id: defaultThreadId }] : [])
			]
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
	const places: (string | null)[] = [];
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
			places.push(thread?.id ?? null);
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
		// an assistant can still write into a road whose project was deleted
		for (const id of used.keys()) await reviveThread(userId, id, tx);
		const written = items.map((item, i) => ({
			what: whatIs[item.type],
			did: 'created' as const,
			title: item.body,
			threadId: places[i],
			refId: ids[i]
		}));
		await record(
			tx,
			userId,
			(['NOTE', 'TODO', 'LOOP'] as const).flatMap((type): Entry[] => {
				const some = written.filter((w) => w.what === whatIs[type]);
				// a pasted plan is one entry, not forty
				return some.length > 5
					? [
							{
								what: whatIs[type],
								did: 'many' as const,
								title: `${some.length} ${MANY[type]}`,
								detail: some.map((w) => nameOf(w.title)).join(', '),
								threadId: some.every((w) => w.threadId === some[0].threadId)
									? some[0].threadId
									: null
							}
						]
					: some;
			})
		);
	});
	await emit(userId, 'item.created', created);
	return { ok: true, count: items.length, projects: [...used.values()], ids };
}

// ---------------------------------------------------------------- changes

async function threadOf(tx: Tx, userId: string, id: string) {
	return tx.item.findFirst({
		where: { id, userId },
		select: { threadId: true, type: true, body: true, nodeId: true }
	});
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
): Promise<'ok' | 'missing' | 'unanswered' | 'locked'> {
	const result = await db.$transaction(async (tx) => {
		const item = await threadOf(tx, userId, id);
		if (!item || item.type === 'NOTE') return 'missing';
		if (item.type === 'LOOP' && status === 'DONE' && !resolution) return 'unanswered';
		if (status === 'DONE' && item.nodeId && (await isLocked(tx, userId, item.nodeId)))
			return 'locked';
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
		await record(tx, userId, {
			what: item.type === 'LOOP' ? 'question' : 'todo',
			did: open ? 'reopened' : status === 'DONE' ? 'done' : 'dropped',
			title: item.body,
			detail: (!open && resolution) || '',
			threadId: item.threadId,
			refId: id
		});
		return 'ok';
	});
	if (result === 'ok' && status !== 'OPEN')
		await emit(userId, 'item.closed', [{ id, status, resolution }]);
	return result;
}

/** Changes what a to-do, one of its steps or a question says; on a road, its line there too. */
export async function editItem(userId: string, id: string, body: string) {
	return db.$transaction(async (tx) => {
		const item = await threadOf(tx, userId, id);
		if (!item) return false;
		if (item.body === body) return true;
		await tx.item.updateMany({ where: { id, userId }, data: { body, tags: tagsOf(body) } });
		if (item.nodeId) await renameOnRoad(tx, item.nodeId, item.body, body);
		if (item.threadId) await touchThreads(tx, [item.threadId]);
		await record(tx, userId, {
			what: whatIs[item.type],
			did: 'edited',
			title: body,
			threadId: item.threadId,
			refId: id
		});
		return true;
	});
}

/** Changes what a note says. */
export async function updateNote(userId: string, id: string, body: string) {
	return db.$transaction(async (tx) => {
		const note = await threadOf(tx, userId, id);
		if (note?.type !== 'NOTE') return false;
		await tx.item.updateMany({ where: { id, userId }, data: { body, tags: tagsOf(body) } });
		if (note.threadId) await touchThreads(tx, [note.threadId]);
		if (note.body !== body)
			await record(tx, userId, {
				what: 'note',
				did: 'edited',
				title: body,
				threadId: note.threadId,
				refId: id
			});
		return true;
	});
}

/** Puts an open item on another day, or on no day (someday). Steps move with it. */
export async function moveItem(userId: string, id: string, day: Day | null) {
	const date = day ? dayToDate(day) : null;
	return db.$transaction(async (tx) => {
		const item = await tx.item.findFirst({
			where: { id, userId, parentId: null },
			select: { type: true, body: true, threadId: true }
		});
		if (!item) return false;
		await tx.item.updateMany({
			where: { userId, OR: [{ id }, { parentId: id }] },
			data: { day: date }
		});
		await record(tx, userId, {
			what: whatIs[item.type],
			did: 'moved',
			title: item.body,
			detail: day ? `For ${longDayLabel(day)}` : 'For someday',
			threadId: item.threadId,
			refId: id
		});
		return true;
	});
}

/** Adds a checklist step to a to-do. Only to-dos have steps. */
export async function addStep(userId: string, parentId: string, body: string) {
	return db.$transaction(async (tx) => {
		const parent = await tx.item.findFirst({
			where: { id: parentId, userId, type: 'TODO', parentId: null },
			select: {
				body: true,
				threadId: true,
				nodeId: true,
				day: true,
				_count: { select: { children: { where: { type: 'TODO' } } } }
			}
		});
		if (!parent) return false;
		const step = await tx.item.create({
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
		if (parent.nodeId) await stepOnRoad(tx, parent.nodeId, step);
		await record(tx, userId, {
			what: 'todo',
			did: 'step',
			title: parent.body,
			detail: body,
			threadId: parent.threadId,
			refId: parentId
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
			select: { threadId: true, type: true, body: true }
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
		await record(tx, userId, {
			what: whatIs[parent.type],
			did: 'replied',
			title: parent.body,
			detail: body,
			threadId: parent.threadId,
			refId: parentId
		});
		if (parent.threadId) await touchThreads(tx, [parent.threadId]);
		return true;
	});
}

/** Turns a note into a to-do or an open question. */
export async function convertNote(userId: string, id: string, type: 'TODO' | 'LOOP') {
	return db.$transaction(async (tx) => {
		const where = { id, userId, type: 'NOTE', parentId: null } as const;
		const note = await tx.item.findFirst({ where, select: { body: true, threadId: true } });
		if (!note) return false;
		await tx.item.updateMany({ where, data: { type, status: 'OPEN' } });
		await record(tx, userId, {
			what: 'note',
			did: 'turned',
			title: note.body,
			threadId: note.threadId,
			refId: id
		});
		return true;
	});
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
	if (threadId && !(await db.thread.count({ where: { id: threadId, userId, roadOnly: false } })))
		return false;
	return db.$transaction(async (tx) => {
		const item = await tx.item.findFirst({
			where: { id, userId, parentId: null },
			select: { threadId: true, nodeId: true, type: true, body: true }
		});
		if (!item) return false;
		// a road belongs to its project
		if (item.nodeId && item.threadId !== threadId) await takeOffRoad(tx, userId, item.nodeId);
		await tx.item.update({ where: { id }, data: { threadId } });
		await tx.item.updateMany({ where: { parentId: id, userId }, data: { threadId } });
		if (threadId) await touchThreads(tx, [threadId]);
		await record(tx, userId, {
			what: whatIs[item.type],
			did: 'filed',
			title: item.body,
			detail: threadId ? '' : 'In no project any more',
			threadId,
			refId: id
		});
		return true;
	});
}

/** Deletes a line; its steps go with it, and if it's on a roadmap, its place there. */
export async function deleteItem(userId: string, id: string) {
	return db.$transaction(async (tx) => {
		const item = await tx.item.findFirst({
			where: { id, userId },
			select: { nodeId: true, type: true, body: true, threadId: true }
		});
		if (!item) return false;
		await record(tx, userId, {
			what: whatIs[item.type],
			did: 'deleted',
			title: item.body,
			threadId: item.threadId,
			refId: id
		});
		if (item.nodeId) await takeOffRoad(tx, userId, item.nodeId, false);
		await tx.item.delete({ where: { id } });
		await forgetGone(tx, userId);
		return true;
	});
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

/** The next stop on each roadmap, for Today. A paused project waits. */
export async function nextStops(userId: string, limit = 3) {
	const ids = (await ownRoads(userId))
		.filter((r) => r.thread.status === 'ACTIVE')
		.map((r) => r.stages.find((s) => !s.done)?.item)
		.flatMap((i) => (i?.status === 'OPEN' ? i.id : []))
		.slice(0, limit);
	const rows = await db.item.findMany({
		where: { userId, id: { in: ids } },
		select: itemSelect
	});
	return ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);
}

/** Puts one to-do at the end of its project's roadmap, or takes it off. */
export async function setOnRoad(
	userId: string,
	id: string,
	on: boolean
): Promise<'ok' | 'missing' | 'full'> {
	const item = await db.item.findFirst({
		where: { id, userId, ...topLevel, type: 'TODO', threadId: { not: null } },
		select: { threadId: true, nodeId: true, body: true }
	});
	if (!item?.threadId) return 'missing';
	const { threadId, nodeId } = item;
	return db.$transaction(async (tx) => {
		if (on && !nodeId && !(await putOnRoad(tx, userId, threadId, [id]))) return 'full';
		if (on !== !!nodeId)
			await record(tx, userId, {
				what: 'roadmap',
				did: on ? 'on' : 'off',
				title: item.body,
				threadId,
				refId: id
			});
		if (!on && nodeId) await takeOffRoad(tx, userId, nodeId);
		return 'ok';
	});
}

export function countOpen(userId: string) {
	return db.item.count({ where: { userId, ...topLevel, ...unfinished } });
}

/**
 * Sticky notes: notes that aren't in any project yet, newest first. They stay
 * here until filed into a project, turned into a to-do, or deleted.
 */
export async function stickyNotes(userId: string) {
	// a long text pasted on a day is to read, not to stick up; and this is loaded on every page
	const pages = await db.$queryRaw<{ id: string }[]>`
		SELECT id FROM "Item"
		WHERE "userId" = ${userId}::uuid AND "threadId" IS NULL AND "parentId" IS NULL AND type = 'NOTE'
			AND (length(body) > 20000 OR (length(body) > ${LONG} AND (day IS NOT NULL OR body LIKE '# %')))`;
	return db.item.findMany({
		where: {
			userId,
			type: 'NOTE',
			threadId: null,
			...topLevel,
			...(pages.length && { id: { notIn: pages.map((p) => p.id) } })
		},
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
