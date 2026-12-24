import { randomUUID } from 'node:crypto';
import { tagsOf } from '#lib/capture/parse.js';
import {
	asks,
	countRoad,
	everyNode,
	fit,
	lineText,
	readRoad,
	stageNote,
	tick,
	ticks,
	type RoadNode
} from '#lib/outline.js';
import type { OwnRoad } from '#lib/schemas/own-road.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { createThread } from '#lib/server/repositories/thread.js';

// Roadmaps that stand on their own. (A project's own to-dos in order, its path,
// are in items.ts.) Made into a project, their lines are linked to its to-dos, and
// from then on the to-do says what is done: see readRoad().

type Tx = Prisma.TransactionClient;
const LONG = { timeout: 20_000 };

const select = {
	id: true,
	title: true,
	description: true,
	threadId: true,
	fromSlug: true,
	fromAuthor: true,
	updatedAt: true,
	thread: { select: { id: true, title: true, slug: true, status: true } },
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
			item: { select: { id: true, type: true, status: true } }
		}
	}
} as const satisfies Prisma.RoadmapSelect;

const read = ({ nodes, ...road }: Prisma.RoadmapGetPayload<{ select: typeof select }>) => {
	const stages = readRoad(nodes);
	return { ...road, stages, ...countRoad(stages) };
};
export type OwnRoadmap = ReturnType<typeof read>;

/** All of them, or the ones shown in a project. */
export async function ownRoads(userId: string, threadId?: string) {
	const rows = await db.roadmap.findMany({
		where: threadId
			? { userId, threadId }
			: { userId, OR: [{ threadId: null }, { thread: { status: { not: 'ARCHIVED' } } }] },
		orderBy: { updatedAt: 'desc' },
		take: 100,
		select
	});
	return rows.map(read);
}

export async function ownRoad(userId: string, id: string, tx: Tx = db) {
	const row = await tx.roadmap.findFirst({ where: { id, userId }, select });
	return row && read(row);
}

/** Roadmaps in no project yet: a project can be made of these, or show them. */
export function freeRoads(userId: string) {
	return db.roadmap.findMany({
		where: { userId, threadId: null },
		orderBy: { updatedAt: 'desc' },
		take: 100,
		select: { id: true, title: true, description: true }
	});
}

const owns = (userId: string, threadId: string) =>
	db.thread.count({ where: { id: threadId, userId } });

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
			icon: l.icon
		};
	});
}

/** Null if the project isn't the user's. */
export async function createRoad(
	userId: string,
	road: OwnRoad,
	/** made of a published one: what was ticked, line by line, and where it's from */
	copy?: { done: boolean[]; fromSlug: string; fromAuthor: string }
): Promise<string | null> {
	if (road.threadId && !(await owns(userId, road.threadId))) return null;
	const id = randomUUID();
	// ids sent with a new roadmap would be somebody's existing lines
	const lines = road.lines.map((l) => ({ ...l, id: undefined }));
	await db.$transaction([
		db.roadmap.create({
			data: {
				id,
				userId,
				title: road.title,
				description: road.description || null,
				threadId: road.threadId || null,
				fromSlug: copy?.fromSlug,
				fromAuthor: copy?.fromAuthor
			}
		}),
		db.roadNode.createMany({
			data: toRows(id, lines).map((r, i) => ({ ...r, done: copy?.done[i] ?? false }))
		})
	]);
	return id;
}

export async function saveRoad(
	userId: string,
	id: string,
	road: OwnRoad
): Promise<'ok' | 'missing' | 'changed'> {
	return db
		.$transaction(async (tx) => {
			const before = await ownRoad(userId, id, tx);
			if (!before) return 'missing';
			// taking the version first makes a second save at the same moment fail
			const { count } = await tx.roadmap.updateMany({
				where: { id, userId, updatedAt: before.updatedAt },
				data: { title: road.title, description: road.description || null }
			});
			if (!count || before.updatedAt.toISOString() !== road.version) throw new Changed();
			const old = new Map(everyNode(before.stages).map((n) => [n.id, n]));
			if (road.lines.some((l) => l.id && !old.has(l.id))) throw new Changed();

			const rows = toRows(id, road.lines);
			const added = rows.filter((r) => !old.has(r.id));
			// parents come before what's under them, but an old one can be under a new one
			await tx.roadNode.createMany({ data: added.map((r) => ({ ...r, parentId: null })) });
			for (const r of rows) {
				const was = old.get(r.id);
				const same =
					was &&
					(['parentId', 'kind', 'title', 'url', 'note', 'label', 'icon'] as const).every(
						(k) => was[k] === r[k]
					);
				await tx.roadNode.update({
					where: { id: r.id },
					data: same ? { position: r.position } : r
				});
				if (was?.item && lineText(was) !== lineText(r))
					await tx.item.updateMany({
						where: { id: was.item.id, userId, body: lineText(was) }, // reworded there: leave it
						data: { body: lineText(r), tags: tagsOf(r.title) }
					});
			}
			await tx.roadNode.deleteMany({
				where: { roadmapId: id, id: { notIn: rows.map((r) => r.id) } }
			});
			// a project was made of this one: what's new becomes to-dos there as well
			if (before.threadId && [...old.values()].some((n) => n.item)) {
				const now = await ownRoad(userId, id, tx);
				if (now)
					await fill(tx, userId, before.threadId, now.stages, new Set(added.map((r) => r.id)));
			}
			return 'ok' as const;
		}, LONG)
		.catch((e: unknown) => {
			if (e instanceof Changed) return 'changed' as const;
			throw e;
		});
}
class Changed extends Error {}

/** Its lines go with it. To-dos made of them stay, as ordinary to-dos. */
export async function deleteRoad(userId: string, id: string) {
	const { count } = await db.roadmap.deleteMany({ where: { id, userId } });
	return count > 0;
}

/**
 * Shows a roadmap in a project, or in none. Only that: no to-dos are made. Leaving
 * a project that was made of it, the roadmap keeps what was done and lets go of the to-dos.
 */
export async function placeRoad(userId: string, id: string, threadId: string | null) {
	if (threadId && !(await owns(userId, threadId))) return false;
	return db.$transaction(async (tx) => {
		const road = await ownRoad(userId, id, tx);
		if (!road) return false;
		if (road.threadId === threadId) return true;
		const nodes = everyNode(road.stages);
		const linked = nodes.filter((n) => n.item).map((n) => n.id);
		if (linked.length) {
			for (const done of [true, false])
				await tx.roadNode.updateMany({
					where: { id: { in: nodes.filter((n) => n.done === done).map((n) => n.id) } },
					data: { done }
				});
			await tx.item.updateMany({
				where: { userId, nodeId: { in: linked } },
				data: { nodeId: null }
			});
		}
		await tx.roadmap.update({ where: { id }, data: { threadId, updatedAt: road.updatedAt } });
		return true;
	}, LONG);
}

/**
 * Writes a roadmap into its project: stops become to-dos with what's in them as steps,
 * questions become open questions, links stay reference. With `only`, just those lines.
 */
async function fill(
	tx: Tx,
	userId: string,
	threadId: string,
	stages: RoadNode[],
	only?: Set<string>
) {
	const now = Date.now();
	let n = 0;
	const wanted = (node: RoadNode) => ticks(node) && !node.item && (!only || only.has(node.id));
	const rows: Prisma.ItemCreateManyInput[] = [];
	const add = (node: RoadNode, more: Partial<Prisma.ItemCreateManyInput> = {}) => {
		const id = randomUUID();
		const done = node.done && more.type !== 'LOOP';
		rows.push({
			id,
			userId,
			threadId,
			nodeId: node.id,
			type: 'TODO',
			status: done ? 'DONE' : 'OPEN',
			closedAt: done ? new Date(now) : null,
			body: lineText(node),
			tags: tagsOf(node.title),
			day: null, // someday: a whole roadmap must not land on Today
			createdAt: new Date(now + n++), // lists go by time, so this keeps the order
			...more
		});
		return id;
	};
	for (const stage of stages) {
		for (const node of everyNode([stage]))
			if (asks(node) && wanted(node)) add(node, { type: 'LOOP' });
		let parentId = stage.item?.type === 'TODO' ? stage.item.id : null;
		if (!asks(stage) && wanted(stage)) parentId = add(stage);
		if (!parentId) continue;
		for (const [position, topic] of stage.children.entries())
			if (!asks(topic) && wanted(topic)) add(topic, { parentId, position });
	}
	await tx.item.createMany({ data: rows });
}

/** A new project out of a roadmap: its to-dos, questions and reference, and the road itself. */
export async function projectFromRoad(
	userId: string,
	id: string,
	project: { title: string; description?: string }
): Promise<{ slug: string } | null> {
	const road = await ownRoad(userId, id);
	if (!road || road.threadId) return null;
	const thread = await createThread(userId, { ...project, kind: 'PROJECT' });
	const made = await db.$transaction(async (tx) => {
		const { count } = await tx.roadmap.updateMany({
			where: { id, userId, threadId: null },
			data: { threadId: thread.id, updatedAt: road.updatedAt }
		});
		if (!count) return false;
		// for a list that goes by time: what it explains first, then what to do
		const before = Date.now() - road.stages.length;
		const notes = road.stages.map(stageNote).filter(Boolean);
		await tx.item.createMany({
			data: notes.map((body, i) => ({
				userId,
				threadId: thread.id,
				type: 'NOTE' as const,
				body,
				tags: tagsOf(body),
				createdAt: new Date(before + i)
			}))
		});
		await fill(tx, userId, thread.id, road.stages);
		return true;
	}, LONG);
	if (made) return { slug: thread.slug };
	await db.thread.delete({ where: { id: thread.id } });
	return null;
}

/** Ticks a line, with everything under it. 'question': it has to be answered in its project. */
export async function tickRoad(
	userId: string,
	id: string,
	nodeId: string,
	on: boolean
): Promise<'ok' | 'missing' | 'question'> {
	return db.$transaction(async (tx) => {
		// one at a time per roadmap, so two quick ticks don't undo each other
		await tx.$queryRaw`select id from "Roadmap" where id = ${id}::uuid for update`;
		const road = await ownRoad(userId, id, tx);
		const node = road && everyNode(road.stages).find((n) => n.id === nodeId);
		if (!road || !node) return 'missing';
		if (node.item?.type === 'LOOP') return 'question';
		const change = tick(road.stages, nodeId, on);
		if (!change) return 'missing';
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
		if (road.threadId)
			await tx.thread.update({
				where: { id: road.threadId },
				data: { lastActivityAt: new Date() }
			});
		return 'ok';
	});
}
