import { categoryLabel } from '#lib/categories.js';
import { plainItem, plainStep, saidOf, type PlainProject } from '#lib/copy.js';
import { db } from '#lib/server/db/client.js';
import { activeThreadDecisions } from '#lib/server/repositories/decisions.js';
import { itemSelect } from '#lib/server/repositories/items.js';
import { projectRoad } from '#lib/server/repositories/roadmaps.js';

/** A whole project to copy: its road, then what's in it beside the road. Null if not theirs. */
export async function projectCopy(
	userId: string,
	slug: string,
	origin: string
): Promise<PlainProject | null> {
	const thread = await db.thread.findFirst({
		where: { userId, slug },
		select: {
			id: true,
			title: true,
			description: true,
			category: true,
			status: true,
			nextStep: true
		}
	});
	if (!thread) return null;
	const [road, rows, decisions] = await Promise.all([
		projectRoad(userId, thread.id),
		db.item.findMany({
			where: {
				userId,
				threadId: thread.id,
				// what's on the road can hang off its stop
				AND: [
					{ OR: [{ parentId: null }, { nodeId: { not: null } }] },
					{ OR: [{ status: null }, { status: { not: 'DROPPED' } }] }
				]
			},
			orderBy: { createdAt: 'asc' },
			select: itemSelect
		}),
		activeThreadDecisions(userId, thread.id)
	]);
	const said = new Map(rows.flatMap((i) => (i.nodeId ? [[i.nodeId, saidOf(i, origin)]] : [])));
	const beside = (type: 'TODO' | 'LOOP' | 'NOTE') =>
		rows.filter((i) => !i.nodeId && i.type === type).map((i) => plainItem(i, origin));
	return {
		title: thread.title,
		...(thread.description && { description: thread.description }),
		...(thread.category && { category: categoryLabel(thread.category) }),
		status: thread.status.toLowerCase(),
		...(thread.nextStep && { next_step: thread.nextStep }),
		roadmap: road?.stages.map((s) => plainStep(s, origin, said)) ?? [],
		todos: beside('TODO'),
		questions: beside('LOOP'),
		notes: beside('NOTE'),
		decisions: decisions.map((d) => ({
			title: d.title,
			decision: d.decision,
			why: d.reasoning,
			decided: d.decidedAt.toISOString().slice(0, 10)
		}))
	};
}
