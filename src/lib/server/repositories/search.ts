import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { matchLine } from '#lib/utils/match-line.js';
import { itemSelect } from './items.js';
import { firstName } from './walking.js';

// what was dropped in the project isn't on its road
const onRoad = {
	OR: [{ item: null }, { item: { status: { not: 'DROPPED' } } }]
} satisfies Prisma.RoadNodeWhereInput;
const roadOf = {
	select: { id: true, thread: { select: { title: true, slug: true } } }
} satisfies Prisma.RoadNodeSelect['roadmap'];

export type SearchFilters = { q: string; project?: string; tag?: string };

/**
 * Search everything a user has written. A match inside a reply or a step
 * returns the line it belongs to, so results always read in context.
 */
export async function searchEverything(userId: string, { q, project, tag }: SearchFilters) {
	const has = { contains: q, mode: 'insensitive' } as const;
	const inProject = project ? { threadId: project } : {};

	const [items, decisions, projects, pages] = await Promise.all([
		db.item.findMany({
			where: {
				userId,
				parentId: null,
				...inProject,
				...(tag && { tags: { has: tag } }),
				OR: [{ body: has }, { resolution: has }, { children: { some: { body: has } } }]
			},
			orderBy: { createdAt: 'desc' },
			take: 100,
			select: itemSelect
		}),
		db.decision.findMany({
			where: {
				userId,
				...inProject,
				OR: [
					{ title: has },
					{ decision: has },
					{ reasoning: has },
					{ context: has },
					{ alternatives: has },
					{ consequences: has }
				]
			},
			orderBy: { decidedAt: 'desc' },
			take: 50,
			select: {
				id: true,
				title: true,
				decision: true,
				reasoning: true,
				status: true,
				decidedAt: true,
				thread: { select: { id: true, title: true, slug: true } }
			}
		}),
		project
			? Promise.resolve([])
			: db.thread.findMany({
					where: {
						userId,
						roadOnly: false,
						OR: [{ title: has }, { description: has }, { nextStep: has }]
					},
					orderBy: { lastActivityAt: 'desc' },
					take: 20,
					select: { id: true, title: true, slug: true, description: true, nextStep: true }
				}),
		// what's written on the stops. A stop's name is a to-do's too, so that's found already
		tag
			? Promise.resolve([])
			: db.roadNode.findMany({
					where: {
						roadmap: { userId, ...inProject },
						AND: [onRoad, { OR: [{ note: has }, { label: has }, { item: null, title: has }] }]
					},
					orderBy: [{ roadmap: { updatedAt: 'desc' } }, { position: 'asc' }],
					take: 50,
					select: { id: true, title: true, note: true, label: true, roadmap: roadOf }
				})
	]);

	return {
		notes: items.filter((i) => i.type === 'NOTE'),
		loops: items.filter((i) => i.type !== 'NOTE'),
		decisions,
		projects,
		pages: pages.map(({ note, ...p }) => ({ ...p, line: matchLine(note, q) || p.label }))
	};
}

export type SearchResults = Awaited<ReturnType<typeof searchEverything>>;

export type Hit = {
	kind: 'note' | 'todo' | 'question' | 'decision' | 'road';
	id: string;
	text: string;
	/** done, dropped or answered */
	closed: boolean;
	project: { title: string; slug: string } | null;
	/** on a roadmap: which one, and what of its page matched */
	road?: { id: string; line: string; /** someone else's, walked along */ along?: boolean };
};

/** The best few matches while you type, for the search box (⌘K). */
export async function quickSearch(userId: string, q: string): Promise<Hit[]> {
	const has = { contains: q, mode: 'insensitive' } as const;
	const project = { select: { title: true, slug: true } };
	const [items, decisions, nodes, along] = await Promise.all([
		db.item.findMany({
			// what's on a road is found there
			where: {
				userId,
				parentId: null,
				body: has,
				OR: [{ nodeId: null }, { status: 'DROPPED' }]
			},
			orderBy: { createdAt: 'desc' },
			take: 12,
			select: { id: true, type: true, status: true, body: true, thread: project }
		}),
		db.decision.findMany({
			where: { userId, OR: [{ title: has }, { decision: has }, { reasoning: has }] },
			orderBy: { decidedAt: 'desc' },
			take: 4,
			select: { id: true, title: true, thread: project }
		}),
		db.roadNode.findMany({
			where: {
				roadmap: { userId },
				AND: [
					onRoad,
					{ OR: [{ title: has }, { note: has }, { label: has }, { item: { body: has } }] }
				]
			},
			orderBy: [{ roadmap: { updatedAt: 'desc' } }, { position: 'asc' }],
			take: 5,
			select: {
				id: true,
				title: true,
				note: true,
				label: true,
				item: { select: { status: true } },
				roadmap: roadOf
			}
		}),
		db.walker.findMany({
			where: { userId, roadmap: { userId: { not: userId }, thread: { title: has } } },
			take: 3,
			select: {
				roadmap: {
					select: {
						id: true,
						user: { select: { name: true } },
						thread: { select: { title: true } }
					}
				}
			}
		})
	]);
	const kinds = { NOTE: 'note', TODO: 'todo', LOOP: 'question' } as const;
	return [
		...along.map(({ roadmap: r }) => ({
			kind: 'road' as const,
			id: r.id,
			text: r.thread.title,
			closed: false,
			project: null,
			road: { id: r.id, line: `With ${firstName(r.user.name)}`, along: true }
		})),
		...nodes.map((n) => ({
			kind: 'road' as const,
			id: n.id,
			text: n.title,
			closed: n.item?.status === 'DONE',
			project: n.roadmap.thread,
			road: {
				id: n.roadmap.id,
				line: n.title.toLowerCase().includes(q.toLowerCase()) ? '' : matchLine(n.note, q) || n.label
			}
		})),
		...items.map((i) => ({
			kind: kinds[i.type],
			id: i.id,
			text: i.body,
			closed: i.type !== 'NOTE' && i.status !== 'OPEN',
			project: i.thread
		})),
		...decisions.map((d) => ({
			kind: 'decision' as const,
			id: d.id,
			text: d.title,
			closed: false,
			project: d.thread
		}))
	];
}
