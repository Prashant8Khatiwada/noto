import { db } from '#lib/server/db/client.js';
import { itemSelect } from './items.js';

export type SearchFilters = { q: string; project?: string; tag?: string };

/**
 * Search everything a user has written. A match inside a reply or a step
 * returns the line it belongs to, so results always read in context.
 */
export async function searchEverything(userId: string, { q, project, tag }: SearchFilters) {
	const has = { contains: q, mode: 'insensitive' } as const;
	const inProject = project ? { threadId: project } : {};

	const [items, decisions, projects] = await Promise.all([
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
						OR: [{ title: has }, { description: has }, { nextStep: has }]
					},
					orderBy: { lastActivityAt: 'desc' },
					take: 20,
					select: { id: true, title: true, slug: true, description: true, nextStep: true }
				})
	]);

	return {
		notes: items.filter((i) => i.type === 'NOTE'),
		loops: items.filter((i) => i.type !== 'NOTE'),
		decisions,
		projects
	};
}

export type SearchResults = Awaited<ReturnType<typeof searchEverything>>;

export type Hit = {
	kind: 'note' | 'todo' | 'question' | 'decision';
	id: string;
	text: string;
	/** done, dropped or answered */
	closed: boolean;
	project: { title: string; slug: string } | null;
};

/** The best few matches while you type, for the search box (⌘K). */
export async function quickSearch(userId: string, q: string): Promise<Hit[]> {
	const has = { contains: q, mode: 'insensitive' } as const;
	const project = { select: { title: true, slug: true } };
	const [items, decisions] = await Promise.all([
		db.item.findMany({
			where: { userId, parentId: null, body: has },
			orderBy: { createdAt: 'desc' },
			take: 12,
			select: { id: true, type: true, status: true, body: true, thread: project }
		}),
		db.decision.findMany({
			where: { userId, OR: [{ title: has }, { decision: has }, { reasoning: has }] },
			orderBy: { decidedAt: 'desc' },
			take: 4,
			select: { id: true, title: true, thread: project }
		})
	]);
	const kinds = { NOTE: 'note', TODO: 'todo', LOOP: 'question' } as const;
	return [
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
