import { randomUUID } from 'node:crypto';
import { tagsOf } from '#lib/capture/parse.js';
import {
	asks,
	countRoad,
	everyNode,
	fit,
	lineText,
	MAX_LINES,
	readRoad,
	reword,
	stageNote,
	tick,
	ticks,
	type RoadNode
} from '#lib/outline.js';
import { stopOf } from '#lib/road-draft.js';
import type { OwnRoad } from '#lib/schemas/own-road.js';
import { MAX_STOPS } from '#lib/schemas/roadmap.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { record } from '#lib/server/repositories/activity.js';
import { forgetGone } from '#lib/server/repositories/marks.js';
import { isLocked } from '#lib/server/repositories/quiz.js';
import {
	createThread,
	deleteThread,
	letGo,
	updateThread
} from '#lib/server/repositories/thread.js';
import { emit } from '#lib/server/repositories/webhooks.js';

// A project and its roadmap are one thing. The road holds how it's drawn: the order,
// names, pictures, pages and links. The project holds what's to be done: every stop and
// step is a to-do there (Item.nodeId), every question an open question. Whether something
// is done, and when, is always the to-do's to say: see readRoad().

type Tx = Prisma.TransactionClient;
const LONG = { timeout: 20_000 };

const select = {
	id: true,
	threadId: true,
	fromSlug: true,
	fromAuthor: true,
	updatedAt: true,
	thread: {
		select: {
			id: true,
			title: true,
			description: true,
			category: true,
			slug: true,
			status: true,
			/** its project was deleted, and it was kept */
			roadOnly: true
		}
	},
	nodes: {
		orderBy: { position: 'asc' },
		select: {
			id: true,
			parentId: true,
			kind: true,
			title: true,
			url: true,
			note: true,
			label: true,
			icon: true,
			done: true,
			item: {
				select: {
					id: true,
					type: true,
					status: true,
					day: true,
					closedAt: true,
					body: true,
					parentId: true,
					position: true
				}
			}
		}
	}
} as const satisfies Prisma.RoadmapSelect;

type Row = Prisma.RoadmapGetPayload<{ select: typeof select }>;
const read = ({ nodes, ...road }: Row) => {
	const stages = readRoad(nodes);
	const { title, description, category } = road.thread;
	return { ...road, title, description, category, stages, ...countRoad(stages) };
};
export type OwnRoadmap = ReturnType<typeof read>;

/** Those of all projects that aren't archived, as the projects are listed. */
export async function ownRoads(userId: string) {
	const rows = await db.roadmap.findMany({
		where: { userId, thread: { status: { not: 'ARCHIVED' } } },
		orderBy: [{ thread: { pinned: 'desc' } }, { thread: { lastActivityAt: 'desc' } }],
		take: 100,
		select
	});
	return rows.map(read);
}

export async function ownRoad(userId: string, id: string, tx: Tx = db) {
	const row = await tx.roadmap.findFirst({ where: { id, userId }, select });
	return row && read(row);
}

/** A project's roadmap; null if it hasn't been drawn. */
export async function projectRoad(userId: string, threadId: string) {
	const row = await db.roadmap.findFirst({ where: { threadId, userId }, select });
	return row && read(row);
}

/** To-dos that aren't on a road and could be: the project's own, and those in no project. */
export async function offRoad(userId: string, threadId: string | null) {
	const rows = await db.item.findMany({
		where: {
			userId,
			type: 'TODO',
			status: 'OPEN',
			parentId: null,
			nodeId: null,
			OR: [{ threadId: null }, ...(threadId ? [{ threadId }] : [])]
		},
		orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
		take: 300,
		select: {
			id: true,
			body: true,
			threadId: true,
			children: {
				where: { type: 'TODO', status: { not: 'DROPPED' }, nodeId: null },
				orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
				select: { id: true, body: true }
			}
		}
	});
	return {
		project: rows.filter((r) => r.threadId),
		loose: rows.filter((r) => !r.threadId)
	};
}

/** Parents and places, worked out from the levels. */
function toRows(roadmapId: string, lines: OwnRoad['lines']) {
	const above: string[] = [];
	return fit(lines).map((l, position) => {
		const id = l.id ?? randomUUID();
		above[l.level] = id;
		return {
			id,
			roadmapId,
			parentId: l.level ? above[l.level - 1] : null,
			position,
			kind: l.kind,
			title: l.title,
			url: l.url,
			note: l.note,
			label: l.label,
			icon: l.icon,
			quiz: l.level ? undefined : l.quiz,
			quizMust: l.level ? undefined : l.quizMust
		};
	});
}

class Stop extends Error {
	constructor(readonly why: 'changed' | 'taken') {
		super(why);
	}
}

/** The to-dos that were put on the road by hand become those lines. */
async function link(
	tx: Tx,
	userId: string,
	threadId: string,
	lines: OwnRoad['lines'],
	rows: { id: string }[]
) {
	const wanted = lines.flatMap((l, i) =>
		l.item && !l.id ? [{ item: l.item, node: rows[i].id }] : []
	);
	for (const { item, node } of wanted) {
		const { count } = await tx.item.updateMany({
			where: {
				id: item,
				userId,
				type: 'TODO',
				nodeId: null,
				OR: [{ threadId }, { threadId: null }]
			},
			data: { nodeId: node, threadId }
		});
		if (!count) throw new Stop('changed');
		// what hangs off it comes along
		await tx.item.updateMany({ where: { parentId: item, userId }, data: { threadId } });
	}
}

/**
 * Draws a roadmap: for a project that has none yet, or as a new project of that name.
 * 'missing': not the user's project. 'taken': it has one. 'changed': a to-do is gone.
 */
export async function createRoad(
	userId: string,
	road: Omit<OwnRoad, 'seen' | 'version'>,
	/** made of a published one: what was ticked, line by line, and where it's from */
	copy?: { done: boolean[]; fromSlug: string; fromAuthor: string }
): Promise<{ id: string; slug: string } | { error: 'missing' | 'taken' | 'changed' }> {
	const about = {
		title: road.title,
		description: road.description || null,
		category: road.category
	};
	const thread = road.threadId
		? await db.thread.findFirst({
				where: { id: road.threadId, userId },
				select: {
					id: true,
					slug: true,
					title: true,
					description: true,
					category: true,
					roadmap: { select: { id: true } }
				}
			})
		: await createThread(
				userId,
				{
					title: about.title,
					description: about.description ?? undefined,
					kind: 'PROJECT',
					category: about.category
				},
				true
			);
	if (!thread) return { error: 'missing' };
	if ('roadmap' in thread && thread.roadmap) return { error: 'taken' };
	const id = randomUUID();
	// ids sent with a new roadmap would be somebody's existing lines
	const lines = road.lines.map((l) => ({ ...l, id: undefined }));
	try {
		await db.$transaction(async (tx) => {
			await tx.roadmap.create({
				data: {
					id,
					userId,
					threadId: thread.id,
					fromSlug: copy?.fromSlug,
					fromAuthor: copy?.fromAuthor
				}
			});
			const rows = toRows(id, lines);
			await tx.roadNode.createMany({
				data: rows.map((r, i) => ({ ...r, done: copy?.done[i] ?? false }))
			});
			await link(tx, userId, thread.id, lines, rows);
			await settle(tx, userId, id);
			await tx.thread.update({ where: { id: thread.id }, data: { lastActivityAt: new Date() } });
			await record(tx, userId, {
				what: 'roadmap',
				did: 'created',
				title: about.title,
				detail: copy?.fromAuthor ? `A copy of one by ${copy.fromAuthor}` : '',
				threadId: thread.id,
				place: about.title,
				refId: id
			});
		}, LONG);
	} catch (e) {
		if (!road.threadId) await db.thread.delete({ where: { id: thread.id } });
		if (e instanceof Stop) return { error: e.why };
		throw e;
	}
	const renamed =
		about.title !== thread.title ||
		about.description !== thread.description ||
		(about.category ?? thread.category) !== thread.category
			? await updateThread(userId, thread.id, about)
			: null;
	return { id, slug: renamed?.slug ?? thread.slug };
}

export async function saveRoad(
	userId: string,
	id: string,
	road: OwnRoad
): Promise<'ok' | 'missing' | 'changed'> {
	try {
		const threadId = await db.$transaction(async (tx) => {
			const before = await ownRoad(userId, id, tx);
			if (!before) return null;
			// taking the version first makes a second save at the same moment fail
			const { count } = await tx.roadmap.updateMany({
				where: { id, userId, updatedAt: before.updatedAt },
				data: { updatedAt: new Date() }
			});
			if (!count || before.updatedAt.toISOString() !== road.version) throw new Stop('changed');
			const old = new Map(everyNode(before.stages).map((n) => [n.id, n]));
			if (road.lines.some((l) => l.id && !old.has(l.id))) throw new Stop('changed');

			const rows = toRows(id, road.lines);
			const added = rows.filter((r) => !old.has(r.id));
			// parents come before what's under them, but an old one can be under a new one
			await tx.roadNode.createMany({ data: added.map((r) => ({ ...r, parentId: null })) });
			for (const r of rows) {
				const was = old.get(r.id);
				const same =
					was &&
					!r.quiz &&
					(['parentId', 'kind', 'title', 'url', 'note', 'label', 'icon'] as const).every(
						(k) => was[k] === r[k]
					);
				await tx.roadNode.update({
					where: { id: r.id },
					data: same ? { position: r.position } : r
				});
				if (was?.item && lineText(was) !== lineText(r)) {
					const { body } = await tx.item.findUniqueOrThrow({
						where: { id: was.item.id },
						select: { body: true }
					});
					const now = reword(body, was, r);
					await tx.item.update({
						where: { id: was.item.id },
						data: { body: now, tags: tagsOf(now) }
					});
				}
			}
			await link(tx, userId, before.threadId, road.lines, rows);

			const kept = new Set(rows.map((r) => r.id));
			const seen = new Set(road.seen);
			const gone = [...old.values()].filter((n) => !kept.has(n.id));
			// put on the road from the project while this was open: they stay, at the end
			for (const [i, n] of gone.filter((n) => !seen.has(n.id)).entries())
				await tx.roadNode.update({ where: { id: n.id }, data: { position: rows.length + i } });
			const left = gone.filter((n) => seen.has(n.id));
			await tx.roadNode.deleteMany({ where: { id: { in: left.map((n) => n.id) } } });
			await settle(tx, userId, id);
			await tidy(
				tx,
				userId,
				left.flatMap((n) => n.item?.id ?? [])
			);
			// what's no longer on it has no project to stay in
			if (before.thread.roadOnly) await letGo(tx, userId, before.threadId);
			await record(tx, userId, {
				what: 'roadmap',
				did: 'edited',
				title: road.title,
				threadId: before.threadId,
				place: road.title,
				refId: id
			});
			await tx.thread.update({
				where: { id: before.threadId },
				data: { lastActivityAt: new Date() }
			});
			const about = {
				title: road.title,
				description: road.description || null,
				category: road.category
			};
			return about.title !== before.title ||
				about.description !== before.description ||
				(about.category ?? before.category) !== before.category
				? { id: before.threadId, about }
				: { id: before.threadId };
		}, LONG);
		if (!threadId) return 'missing';
		if (threadId.about) await updateThread(userId, threadId.id, threadId.about);
		return 'ok';
	} catch (e) {
		if (e instanceof Stop) return 'changed';
		throw e;
	}
}

/** To-dos that were only there because of their line go with it, if nothing was done with them. */
export async function tidy(tx: Tx, userId: string, ids: string[]) {
	const untouched = {
		userId,
		fromRoad: true,
		status: 'OPEN',
		day: null,
		children: { none: {} }
	} as const;
	// steps first, so that a to-do whose steps are all gone counts as one without
	await tx.item.deleteMany({ where: { id: { in: ids }, ...untouched, parentId: { not: null } } });
	await tx.item.deleteMany({ where: { id: { in: ids }, ...untouched } });
}

/**
 * Makes the project match its road: lines without a to-do or question get one, and
 * steps hang off the to-do of the stop they're in. Links stay on the road only.
 */
async function settle(tx: Tx, userId: string, id: string) {
	const row = await tx.roadmap.findUniqueOrThrow({ where: { id }, select });
	const { threadId, stages } = read(row);
	const now = Date.now();
	const rows: Prisma.ItemCreateManyInput[] = [];
	const add = (node: RoadNode, more: Partial<Prisma.ItemCreateManyInput> = {}) => {
		const id = randomUUID();
		rows.push({
			id,
			userId,
			threadId,
			nodeId: node.id,
			fromRoad: true,
			type: 'TODO',
			status: node.done ? 'DONE' : 'OPEN',
			closedAt: node.done ? new Date(now) : null,
			body: lineText(node),
			tags: tagsOf(node.title),
			day: null, // someday: a whole roadmap must not land on Today
			createdAt: new Date(now + rows.length), // lists go by time, so this keeps the order
			...more
		});
		return id;
	};
	const was = new Map(row.nodes.flatMap((n) => (n.item ? [[n.item.id, n.item] as const] : [])));
	const moves: { id: string; parentId: string | null; position: number }[] = [];
	const put = (item: { id: string } | null, parentId: string | null, position: number) => {
		const old = item && was.get(item.id);
		if (!old || (old.parentId === parentId && (!parentId || old.position === position))) return;
		moves.push({ id: old.id, parentId, position });
	};
	// a step made a question in the editor, or the other way round, changes in the project too
	for (const n of stages.flatMap((s) => everyNode([s]))) {
		if (n.item?.status !== 'OPEN') continue;
		const type = asks(n) ? 'LOOP' : 'TODO';
		if (n.item.type === type || n.item.type === 'NOTE') continue;
		// a to-do of someone's own that ends in "?" stays what it is
		if (type === 'LOOP' && n.kind !== 'QUESTION') continue;
		n.item.type = type;
		await tx.item.update({
			where: { id: n.item.id },
			data: { type, ...(type === 'LOOP' && { parentId: null }) }
		});
	}
	for (const stage of stages) {
		const asked = everyNode([stage]).filter((n) => asks(n) && ticks(n) && !n.item);
		let parentId = stage.item?.type === 'TODO' ? stage.item.id : null;
		if (parentId) put(stage.item, null, 0);
		else if (!stage.item && ticks(stage) && !asks(stage)) parentId = add(stage);
		for (const node of asked) add(node, { type: 'LOOP' });
		for (const [position, topic] of stage.children.entries()) {
			if (topic.item?.type === 'TODO') put(topic.item, parentId, position);
			else if (!topic.item && ticks(topic) && !asks(topic)) add(topic, { parentId, position });
		}
	}
	await tx.item.createMany({ data: rows });
	// only now: a step can move under a to-do that was just made
	for (const { id, ...data } of moves) await tx.item.update({ where: { id }, data });
}

/** Takes the roadmap away, drawing and pages. The project stays, with its to-dos. */
export async function deleteRoad(userId: string, id: string) {
	const road = await db.roadmap.findFirst({
		where: { id, userId },
		select: { threadId: true, thread: { select: { title: true, roadOnly: true } } }
	});
	if (!road) return false;
	const { threadId, thread } = road;
	if (thread.roadOnly)
		return !!(await deleteThread(userId, threadId, ['notes', 'decisions', 'todos']));
	return db.$transaction(async (tx) => {
		const { count } = await tx.roadmap.deleteMany({ where: { id, userId } });
		if (count)
			await record(tx, userId, {
				what: 'roadmap',
				did: 'deleted',
				title: thread.title,
				detail: 'The project stayed',
				threadId,
				refId: id
			});
		await forgetGone(tx, userId);
		return count > 0;
	});
}

/**
 * Puts to-dos at the end of their project's road, with their steps; the first one starts
 * it. Returns false if there's no room.
 */
export async function putOnRoad(tx: Tx, userId: string, threadId: string, ids: string[]) {
	if (!ids.length) return true;
	const road = await tx.roadmap.upsert({
		where: { threadId },
		create: { userId, threadId },
		update: {},
		select: {
			id: true,
			nodes: { where: { parentId: null }, select: { id: true } }
		}
	});
	if (road.nodes.length + ids.length > MAX_STOPS) return false;
	const items = await tx.item.findMany({
		where: { id: { in: ids }, userId, threadId, type: 'TODO', parentId: null, nodeId: null },
		select: {
			id: true,
			body: true,
			children: {
				where: { type: 'TODO', nodeId: null },
				orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
				select: { id: true, body: true }
			}
		}
	});
	const last = await tx.roadNode.aggregate({
		where: { roadmapId: road.id },
		_max: { position: true }
	});
	let position = (last._max.position ?? -1) + 1;
	const nodes: Prisma.RoadNodeCreateManyInput[] = [];
	const links: { item: string; node: string }[] = [];
	const add = (node: Omit<Prisma.RoadNodeCreateManyInput, 'roadmapId' | 'position'>) => {
		const id = randomUUID();
		nodes.push({ id, roadmapId: road.id, position: position++, ...node });
		return id;
	};
	for (const item of ids.flatMap((id) => items.find((i) => i.id === id) ?? [])) {
		const { label, title, note, links: urls } = stopOf(item.body);
		const parentId = add({ label, title, note });
		links.push({ item: item.id, node: parentId });
		for (const c of item.children) links.push({ item: c.id, node: add(stepOf(c.body, parentId)) });
		for (const l of urls) add({ parentId, kind: 'LINK', title: l.label.slice(0, 200), url: l.url });
	}
	await tx.roadNode.createMany({ data: nodes });
	for (const l of links) await tx.item.update({ where: { id: l.item }, data: { nodeId: l.node } });
	return true;
}
const stepOf = (body: string, parentId: string) => {
	const s = stopOf(body);
	return {
		parentId,
		title: (s.label ? `${s.label}: ${s.title}` : s.title).slice(0, 200),
		note: s.note,
		url: s.links[0]?.url ?? ''
	};
};

/** A step added to a to-do in the project is on the road as well, if the to-do is. */
export async function stepOnRoad(tx: Tx, stopId: string, step: { id: string; body: string }) {
	const stop = await tx.roadNode.findUnique({ where: { id: stopId }, select: { roadmapId: true } });
	if (!stop) return;
	const last = await tx.roadNode.aggregate({
		where: { roadmapId: stop.roadmapId },
		_max: { position: true }
	});
	const node = await tx.roadNode.create({
		data: {
			roadmapId: stop.roadmapId,
			position: (last._max.position ?? 0) + 1,
			...stepOf(step.body, stopId)
		}
	});
	await tx.item.update({ where: { id: step.id }, data: { nodeId: node.id } });
}

/** A to-do or step says something else now: so does its line. Its page stays, unless it was the
 * to-do's own second line. */
export async function renameOnRoad(tx: Tx, nodeId: string, was: string, now: string) {
	const node = await tx.roadNode.findUnique({
		where: { id: nodeId },
		select: { parentId: true, note: true, url: true, roadmapId: true }
	});
	if (!node) return;
	const says = (body: string) => {
		if (node.parentId) return stepOf(body, node.parentId);
		const { label, title, note } = stopOf(body);
		return { label, title, note };
	};
	const { note, ...line } = says(now);
	await tx.roadNode.update({
		where: { id: nodeId },
		data: { ...line, ...(node.note.trim() === says(was).note && { note }) }
	});
	// an editor that's open on the old name notices
	await tx.roadmap.update({ where: { id: node.roadmapId }, data: { updatedAt: new Date() } });
}

/**
 * Takes a to-do's line off the road. What was written on its page becomes a note in the
 * project, so nothing gets lost.
 */
export async function takeOffRoad(tx: Tx, userId: string, nodeId: string, keep = true) {
	const at = await tx.roadNode.findUnique({
		where: { id: nodeId },
		select: { roadmap: { select }, item: { select: { body: true } } }
	});
	if (!at) return;
	const road = read(at.roadmap);
	const node = everyNode(road.stages).find((n) => n.id === nodeId);
	const note = node && stageNote(node);
	// a to-do's own second line is in the to-do already
	const own = at.item ? stopOf(at.item.body) : null;
	const only = node && !everyNode(node.children).some((n) => n.note.trim() || n.kind === 'LINK');
	if (keep && note && !(only && node.note.trim() === own?.note))
		await tx.item.create({
			data: { userId, threadId: road.threadId, type: 'NOTE', body: note, tags: tagsOf(note) }
		});
	await tx.roadNode.delete({ where: { id: nodeId } });
	// no stops left: there's no road any more
	const empty = !(await tx.roadNode.count({ where: { roadmapId: road.id } }));
	if (empty) await tx.roadmap.delete({ where: { id: road.id } });
	// a road without a project has nowhere to leave things
	if (road.thread.roadOnly) {
		await letGo(tx, userId, road.threadId);
		if (empty) await tx.thread.delete({ where: { id: road.threadId } });
	}
}

/** Deletes a stop or step for good: its line, what's under it, and their to-dos. */
export async function dropLine(userId: string, id: string, nodeId: string) {
	return db.$transaction(async (tx) => {
		await tx.$queryRaw`select id from "Roadmap" where id = ${id}::uuid for update`;
		const road = await ownRoad(userId, id, tx);
		const node = road && everyNode(road.stages).find((n) => n.id === nodeId);
		if (!road || !node) return 'missing' as const;
		if (road.stages.length === 1 && road.stages[0].id === nodeId) return 'last' as const;
		const items = everyNode([node]).flatMap((n) => n.item?.id ?? []);
		await tx.roadNode.delete({ where: { id: nodeId } });
		await tx.item.deleteMany({ where: { userId, id: { in: items } } });
		await forgetGone(tx, userId);
		await settle(tx, userId, id);
		// an editor that's still open on it notices
		await tx.roadmap.update({ where: { id }, data: { updatedAt: new Date() } });
		await tx.thread.update({
			where: { id: road.threadId },
			data: { lastActivityAt: new Date() }
		});
		await record(tx, userId, {
			what: 'roadmap',
			did: 'dropped',
			title: lineText(node),
			threadId: road.threadId,
			refId: nodeId
		});
		return 'ok' as const;
	});
}

/** Puts steps on the way to a stop, before the first one that's still to do there. */
export async function addSteps(userId: string, id: string, stopId: string, titles: string[]) {
	return db.$transaction(async (tx) => {
		await tx.$queryRaw`select id from "Roadmap" where id = ${id}::uuid for update`;
		const road = await ownRoad(userId, id, tx);
		const stop = road?.stages.find((s) => s.id === stopId);
		if (!road || !stop || stop.done || stop.item?.type !== 'TODO') return 'missing' as const;
		const last = await tx.roadNode.aggregate({
			where: { roadmapId: id },
			_max: { position: true },
			_count: true
		});
		if (last._count + titles.length > MAX_LINES) return 'full' as const;
		const before = stop.children.find((c) => ticks(c) && !c.done);
		const at = before
			? (await tx.roadNode.findUniqueOrThrow({ where: { id: before.id } })).position
			: (last._max.position ?? 0) + 1;
		await tx.roadNode.updateMany({
			where: { roadmapId: id, position: { gte: at } },
			data: { position: { increment: titles.length } }
		});
		const nodes = titles.map((title, i) => ({
			id: randomUUID(),
			roadmapId: id,
			parentId: stopId,
			position: at + i,
			title
		}));
		await tx.roadNode.createMany({ data: nodes });
		await settle(tx, userId, id);
		// planned for the day their stop is
		await tx.item.updateMany({
			where: { userId, nodeId: { in: nodes.map((n) => n.id) } },
			data: { day: stop.item.day }
		});
		await tx.thread.update({ where: { id: road.threadId }, data: { lastActivityAt: new Date() } });
		await record(tx, userId, {
			what: 'roadmap',
			did: 'steps',
			title: stop.title,
			detail: titles.join(', '),
			threadId: road.threadId
		});
		return 'ok' as const;
	}, LONG);
}

/** Ticks a line, with everything under it. 'question': it has to be answered. */
export async function tickRoad(
	userId: string,
	id: string,
	nodeId: string,
	on: boolean
): Promise<'ok' | 'missing' | 'question' | 'locked'> {
	const result = await db.$transaction(async (tx) => {
		// one at a time per roadmap, so two quick ticks don't undo each other
		await tx.$queryRaw`select id from "Roadmap" where id = ${id}::uuid for update`;
		const road = await ownRoad(userId, id, tx);
		const node = road && everyNode(road.stages).find((n) => n.id === nodeId);
		if (!road || !node) return 'missing' as const;
		if (node.item?.type === 'LOOP') return 'question' as const;
		if (on && (await isLocked(tx, userId, nodeId))) return 'locked' as const;
		const change = tick(road.stages, nodeId, on);
		if (!change) return 'missing' as const;
		for (const done of [true, false]) {
			const pick = (list: { id: string; done: boolean }[]) =>
				list.filter((x) => x.done === done).map((x) => x.id);
			await tx.roadNode.updateMany({ where: { id: { in: pick(change.nodes) } }, data: { done } });
			await tx.item.updateMany({
				where: { userId, id: { in: pick(change.items) } },
				data: done
					? { status: 'DONE', closedAt: new Date() }
					: { status: 'OPEN', closedAt: null, resolution: null, closedByDecisionId: null }
			});
		}
		await tx.thread.update({
			where: { id: road.threadId },
			data: { lastActivityAt: new Date() }
		});
		// a stop's name written down as the next step is done with the stop
		const reached = road.stages.filter((s) => change.nodes.some((n) => n.id === s.id && n.done));
		await tx.thread.updateMany({
			where: {
				id: road.threadId,
				nextStep: { in: reached.flatMap((s) => [s.title, lineText(s)]) }
			},
			data: { nextStep: null }
		});
		await record(tx, userId, {
			what: 'roadmap',
			did: on ? 'ticked' : 'unticked',
			title: lineText(node),
			threadId: road.threadId,
			refId: nodeId
		});
		return change.items.filter((i) => i.done).map((i) => i.id);
	});
	if (typeof result === 'string') return result;
	await emit(
		userId,
		'item.closed',
		result.map((id) => ({ id, status: 'DONE', resolution: null }))
	);
	return 'ok';
}
