import { randomBytes } from 'node:crypto';
import { stageStop } from '#lib/components/roadmap/stops.js';
import { countRoad, everyNode, readRoad, tick, type NodeRow, type RoadNode } from '#lib/outline.js';
import { progress } from '#lib/roadmap.js';
import { db } from '#lib/server/db/client.js';
import { record } from '#lib/server/repositories/activity.js';
import { isLocked } from '#lib/server/repositories/quiz.js';
import { readQuiz } from '#lib/quiz.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';

// Walking a road together. There is one road, the owner's; everybody ticks it off for
// themselves. The owner's ticks are the to-dos of the project, as ever; the others' are
// WalkTicks. They see the road and its pages, and of each other a first name and how far
// they are: nothing else of the project.

export const MOST = 20;
const LATELY = 2 * 24 * 3_600_000;

const nodeSelect = {
	id: true,
	parentId: true,
	kind: true,
	title: true,
	url: true,
	note: true,
	label: true,
	icon: true,
	done: true,
	item: { select: { id: true, type: true, status: true, closedAt: true } }
} as const satisfies Prisma.RoadNodeSelect;
const select = {
	id: true,
	userId: true,
	walkToken: true,
	user: { select: { name: true } },
	thread: { select: { title: true, description: true, status: true } },
	nodes: { orderBy: { position: 'asc' }, select: nodeSelect },
	walkers: {
		orderBy: { joinedAt: 'asc' },
		select: {
			id: true,
			userId: true,
			user: { select: { name: true } },
			ticks: { select: { nodeId: true, at: true } },
			wavesTo: { select: { fromId: true, at: true } }
		}
	}
} as const satisfies Prisma.RoadmapSelect;
type Row = Prisma.RoadmapGetPayload<{ select: typeof select }>;

export const firstName = (name: string | null) => name?.trim().split(/\s+/)[0] || 'Someone';

/** The road without anything of its project, ticked off by someone else. */
function roadOf(nodes: Row['nodes'], ticked: Map<string, Date>): RoadNode[] {
	const plain: NodeRow[] = nodes
		.filter((n) => n.item?.status !== 'DROPPED')
		.map((n) => ({ ...n, item: null, done: ticked.has(n.id) }));
	return readRoad(plain);
}

function people(road: Row, viewer: string) {
	const mine = road.walkers.find((w) => w.userId === viewer);
	return road.walkers.map((w) => {
		const owner = w.userId === road.userId;
		const at = owner
			? new Map(road.nodes.flatMap((n) => (n.item?.closedAt ? [[n.id, n.item.closedAt]] : [])))
			: new Map(w.ticks.map((t) => [t.nodeId, t.at]));
		const stages = owner ? readRoad(road.nodes) : roadOf(road.nodes, at);
		// the stop they got to last, and when
		const reached = stages
			.filter((s) => s.done)
			.map((s) => ({
				title: s.title,
				at: Math.max(0, ...everyNode([s]).map((n) => at.get(n.id)?.getTime() ?? 0))
			}))
			.toSorted((a, b) => b.at - a.at)[0];
		const lately = (d?: Date) => (d && Date.now() - d.getTime() < LATELY ? d : null);
		return {
			id: w.id,
			name: firstName(w.user.name),
			me: w.userId === viewer,
			owner,
			/** in stops, for its place on the line */
			at: progress(stages.map(stageStop)),
			stops: stages.filter((s) => s.done).length,
			arrived: stages.length > 0 && stages.every((s) => s.done),
			next: stages.find((s) => !s.done)?.title ?? null,
			reached: reached?.at ? { title: reached.title, at: new Date(reached.at) } : null,
			/** they waved at the one looking, and the other way round */
			waved: lately(mine?.wavesTo.find((x) => x.fromId === w.id)?.at),
			greeted: !!mine && !!lately(w.wavesTo.find((x) => x.fromId === mine.id)?.at)
		};
	});
}
export type Person = ReturnType<typeof people>[number];

/** The owner's side: who's on it, and the link to come along. */
export async function company(userId: string, roadmapId: string) {
	const road = await db.roadmap.findFirst({ where: { id: roadmapId, userId }, select });
	if (!road) return null;
	return { token: road.walkToken, people: road.walkers.length > 1 ? people(road, userId) : [] };
}

/** The road for someone who walks along. Null if they don't. */
export async function walk(userId: string, roadmapId: string) {
	const road = await db.roadmap.findFirst({
		where: { id: roadmapId, userId: { not: userId }, walkers: { some: { userId } } },
		select
	});
	const me = road?.walkers.find((w) => w.userId === userId);
	if (!road || !me) return null;
	const stages = roadOf(road.nodes, new Map(me.ticks.map((t) => [t.nodeId, t.at])));
	return {
		id: road.id,
		title: road.thread.title,
		description: road.thread.description,
		by: firstName(road.user.name),
		stages,
		people: people(road, userId),
		...countRoad(stages)
	};
}

/** All roads of others someone walks along, for their list and for Today. */
export async function walks(userId: string) {
	const rows = await db.walker.findMany({
		where: { userId, roadmap: { userId: { not: userId } } },
		orderBy: { joinedAt: 'desc' },
		take: 50,
		select: {
			ticks: { select: { nodeId: true, at: true } },
			roadmap: {
				select: {
					id: true,
					user: { select: { name: true } },
					thread: { select: { title: true } },
					nodes: { orderBy: { position: 'asc' }, select: nodeSelect },
					_count: { select: { walkers: true } }
				}
			}
		}
	});
	return rows.map(({ roadmap: r, ticks }) => ({
		id: r.id,
		title: r.thread.title,
		by: firstName(r.user.name),
		others: r._count.walkers - 1,
		stages: roadOf(r.nodes, new Map(ticks.map((t) => [t.nodeId, t.at])))
	}));
}

/** Ticks a line off for one walker only. */
export async function tickWalk(
	userId: string,
	roadmapId: string,
	nodeId: string,
	on: boolean
): Promise<'ok' | 'missing' | 'locked'> {
	return db.$transaction(async (tx) => {
		const walker = await tx.walker.findFirst({
			where: { roadmapId, userId, roadmap: { userId: { not: userId } } },
			select: { id: true }
		});
		if (!walker) return 'missing';
		// one at a time, so two quick ticks don't undo each other
		await tx.$queryRaw`select id from "Walker" where id = ${walker.id}::uuid for update`;
		const [nodes, ticks] = await Promise.all([
			tx.roadNode.findMany({
				where: { roadmapId },
				orderBy: { position: 'asc' },
				select: nodeSelect
			}),
			tx.walkTick.findMany({ where: { walkerId: walker.id }, select: { nodeId: true, at: true } })
		]);
		const change = tick(roadOf(nodes, new Map(ticks.map((t) => [t.nodeId, t.at]))), nodeId, on);
		if (!change) return 'missing';
		if (on && (await isLocked(tx, userId, nodeId))) return 'locked';
		const line = nodes.find((n) => n.id === nodeId);
		if (line)
			await record(tx, userId, {
				what: 'roadmap',
				did: on ? 'ticked' : 'unticked',
				title: line.title,
				refId: nodeId
			});
		const pick = (done: boolean) => change.nodes.filter((n) => n.done === done).map((n) => n.id);
		await tx.walkTick.deleteMany({ where: { walkerId: walker.id, nodeId: { in: pick(false) } } });
		await tx.walkTick.createMany({
			data: pick(true).map((nodeId) => ({ walkerId: walker.id, nodeId })),
			skipDuplicates: true
		});
		return 'ok';
	});
}

// ---------------------------------------------------------------- coming along

/** Turns the invitation on (the same link if it's on already). */
export async function inviteAlong(userId: string, roadmapId: string) {
	const road = await db.roadmap.findFirst({
		where: { id: roadmapId, userId },
		select: {
			walkToken: true,
			updatedAt: true,
			threadId: true,
			thread: { select: { title: true } }
		}
	});
	if (!road) return false;
	if (road.walkToken) return true;
	await db.$transaction([
		db.roadmap.updateMany({
			where: { id: roadmapId, walkToken: null },
			// not an edit: an open editor can still save
			data: { walkToken: randomBytes(24).toString('base64url'), updatedAt: road.updatedAt }
		}),
		db.walker.upsert({
			where: { roadmapId_userId: { roadmapId, userId } },
			create: { roadmapId, userId },
			update: {}
		})
	]);
	await record(db, userId, {
		what: 'roadmap',
		did: 'opened',
		title: road.thread.title,
		threadId: road.threadId,
		refId: roadmapId
	});
	return true;
}

/** Nobody new can come along; who's on the road stays. The old link is gone for good. */
export async function closeInvite(userId: string, roadmapId: string) {
	const road = await db.roadmap.findFirst({
		where: { id: roadmapId, userId },
		select: {
			updatedAt: true,
			walkToken: true,
			threadId: true,
			thread: { select: { title: true } }
		}
	});
	if (!road) return false;
	await db.roadmap.updateMany({
		where: { id: roadmapId, userId },
		data: { walkToken: null, updatedAt: road.updatedAt }
	});
	if (road.walkToken)
		await record(db, userId, {
			what: 'roadmap',
			did: 'closed',
			title: road.thread.title,
			threadId: road.threadId,
			refId: roadmapId
		});
	return true;
}

/** What an invitation shows: the road's name and its stops, no pages. */
export async function invitation(token: string) {
	if (!/^[\w-]{20,64}$/.test(token)) return null;
	const road = await db.roadmap.findUnique({ where: { walkToken: token }, select });
	if (!road) return null;
	const musts = await db.roadNode.findMany({
		where: { roadmapId: road.id, parentId: null, quizMust: true },
		select: { quiz: true }
	});
	return {
		id: road.id,
		ownerId: road.userId,
		title: road.thread.title,
		by: firstName(road.user.name),
		walkers: road.walkers.map((w) => w.userId),
		stops: roadOf(road.nodes, new Map()).map((s) => ({
			title: s.title,
			label: s.label,
			icon: s.icon
		})),
		/** stops with a quiz that has to be answered to go on */
		musts: musts.filter((n) => readQuiz(n.quiz).length).length
	};
}

export async function comeAlong(userId: string, token: string) {
	const road = await invitation(token);
	if (!road) return { error: 'missing' as const };
	if (road.ownerId === userId || road.walkers.includes(userId)) return { id: road.id };
	return db.$transaction(async (tx) => {
		// one at a time, so the last place isn't given twice
		await tx.$queryRaw`select id from "Roadmap" where id = ${road.id}::uuid for update`;
		if ((await tx.walker.count({ where: { roadmapId: road.id } })) >= MOST)
			return { error: 'full' as const };
		await tx.walker.upsert({
			where: { roadmapId_userId: { roadmapId: road.id, userId } },
			create: { roadmapId: road.id, userId },
			update: {}
		});
		await record(tx, userId, {
			what: 'roadmap',
			did: 'joined',
			title: road.title,
			detail: `With ${road.by}`,
			refId: road.id
		});
		return { id: road.id };
	});
}

/** Someone leaves, or the owner takes them off. Their ticks go with them; the owner stays. */
export async function leaveRoad(userId: string, roadmapId: string, walkerId?: string) {
	const { count } = await db.walker.deleteMany({
		where: walkerId
			? { id: walkerId, roadmapId, userId: { not: userId }, roadmap: { userId } }
			: { roadmapId, userId, roadmap: { userId: { not: userId } } }
	});
	const road =
		count && !walkerId
			? await db.roadmap.findUnique({
					where: { id: roadmapId },
					select: { thread: { select: { title: true } } }
				})
			: null;
	if (road)
		await record(db, userId, {
			what: 'roadmap',
			did: 'left',
			title: road.thread.title,
			refId: roadmapId
		});
	return count > 0;
}

/** Says hello to someone on the same road. */
export async function wave(userId: string, roadmapId: string, toId: string) {
	const me = await db.walker.findFirst({ where: { roadmapId, userId }, select: { id: true } });
	const to = await db.walker.findFirst({ where: { id: toId, roadmapId }, select: { id: true } });
	if (!me || !to || me.id === to.id) return false;
	const at = new Date();
	await db.walkWave.upsert({
		where: { fromId_toId: { fromId: me.id, toId } },
		create: { fromId: me.id, toId, at },
		update: { at }
	});
	return true;
}

/** A picture on a page of a road someone walks along, if it's the road's owner's. */
export async function fileForWalker(userId: string, fileId: string) {
	return db.attachment.findFirst({
		where: {
			id: fileId,
			user: {
				roadmaps: {
					some: {
						walkers: { some: { userId } },
						nodes: { some: { note: { contains: `/files/${fileId}` } } }
					}
				}
			}
		},
		select: { name: true, mime: true, data: true }
	});
}
