import { nameOf, type Did, type What } from '#lib/activity.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';

// The activity log. Every change is written down where it's made, in the same transaction,
// so it doesn't matter whether it came from a page, the API or a connected assistant.

type Tx = Prisma.TransactionClient;
export type Entry = Did & {
	/** a title or a whole text: its first line is kept */
	title: string;
	detail?: string;
	threadId?: string | null;
	/** the project's name, if it's known or about to be gone */
	place?: string;
	refId?: string;
};

/** Changes to the same text within this time are one entry: notes save while you type. */
const SAME = 15 * 60_000;

export async function record(tx: Tx, userId: string, entries: Entry | Entry[]) {
	const list = Array.isArray(entries) ? entries : [entries];
	if (!list.length) return;
	const unnamed = list.flatMap((e) => (e.threadId && e.place === undefined ? [e.threadId] : []));
	const threads = unnamed.length
		? await tx.thread.findMany({
				where: { id: { in: [...new Set(unnamed)] }, userId },
				select: { id: true, title: true }
			})
		: [];
	for (const e of list) {
		if (!e.refId || (e.did !== 'edited' && e.did !== 'moved')) continue;
		await tx.activity.deleteMany({
			where: {
				userId,
				refId: e.refId,
				what: e.what,
				did: e.did,
				createdAt: { gt: new Date(Date.now() - SAME) }
			}
		});
	}
	const now = Date.now();
	await tx.activity.createMany({
		data: list.map((e, i) => ({
			userId,
			what: e.what,
			did: e.did,
			title: nameOf(e.title),
			detail: e.detail ? nameOf(e.detail) : '',
			threadId: e.threadId ?? null,
			place: nameOr(e.place ?? threads.find((t) => t.id === e.threadId)?.title),
			refId: e.refId,
			createdAt: new Date(now + i) // the order they were given in
		}))
	});
}
const nameOr = (title?: string) => (title ? nameOf(title) : '');

const PAGE = 100;

export async function listActivity(
	userId: string,
	f: { what?: What; threadId?: string; after?: string }
) {
	const rows = await db.activity.findMany({
		where: { userId, what: f.what, threadId: f.threadId },
		orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
		...(f.after && { cursor: { id: f.after }, skip: 1 }),
		take: PAGE + 1
	});
	const shown = rows.slice(0, PAGE);
	const ids = (list: (string | null)[]) => [...new Set(list.flatMap((id) => id ?? []))];
	const [threads, decisions, pages] = await Promise.all([
		db.thread.findMany({
			where: { userId, id: { in: ids(shown.map((r) => r.threadId)) } },
			select: { id: true, slug: true, roadmap: { select: { id: true } } }
		}),
		db.decision.findMany({
			where: {
				userId,
				id: { in: ids(shown.map((r) => (r.what === 'decision' ? r.refId : null))) }
			},
			select: { id: true }
		}),
		db.journalPage.findMany({
			where: {
				userId,
				id: { in: ids(shown.map((r) => (r.what === 'journal' ? r.refId : null))) }
			},
			select: { id: true }
		})
	]);
	const entries = shown.map(
		({ id, what, did, title, detail, threadId, place, refId, createdAt }) => {
			const thread = threads.find((t) => t.id === threadId);
			// only what's still there can be gone to
			const href =
				what === 'decision' && decisions.some((d) => d.id === refId)
					? `/decisions/${refId}`
					: what === 'journal' && pages.some((p) => p.id === refId)
						? `/journal/${refId}`
						: what === 'roadmap' && thread?.roadmap
							? `/roadmap/${thread.roadmap.id}`
							: thread
								? `/projects/${thread.slug}`
								: null;
			return { id, what, did, title, detail, place, createdAt, href };
		}
	);
	return { entries, older: rows.length > PAGE ? shown[shown.length - 1].id : null };
}
export type ActivityEntry = Awaited<ReturnType<typeof listActivity>>['entries'][number];

/** The projects there are entries of, the deleted ones too, as they were called last. */
export async function activityPlaces(userId: string) {
	const rows = await db.activity.findMany({
		where: { userId, threadId: { not: null }, place: { not: '' } },
		distinct: ['threadId'],
		orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
		take: 200,
		select: { threadId: true, place: true }
	});
	const there = await db.thread.findMany({ where: { userId }, select: { id: true } });
	return rows.flatMap((r) =>
		r.threadId
			? [{ id: r.threadId, title: r.place, gone: !there.some((t) => t.id === r.threadId) }]
			: []
	);
}

export async function clearActivity(userId: string) {
	await db.activity.deleteMany({ where: { userId } });
}
