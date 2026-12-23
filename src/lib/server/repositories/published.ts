import { createHash } from 'node:crypto';
import { choicesSchema, makePage, roadPageSchema, type Choices } from '#lib/published.js';
import { db } from '#lib/server/db/client.js';
import { Prisma } from '#lib/server/generated/prisma/client.js';
import { dateToDay } from '#lib/utils/day.js';
import { slugify } from '#lib/utils/slug.js';
import { roadItems } from './items.js';

// Publishing a roadmap in two steps: saving makes a draft page, which its owner
// looks at; publishing copies exactly that draft. Nothing is public in between.

const readPage = (json: unknown) => roadPageSchema.safeParse(json).data ?? null;
/** Names one version of a draft, so what gets published is what was looked at. */
const stampOf = (json: unknown) =>
	createHash('sha256').update(JSON.stringify(json)).digest('hex').slice(0, 24);

/** Everything in the project that could be on the page; what's on it is chosen. */
export async function publishMaterial(userId: string, threadId: string) {
	const thread = await db.thread.findFirst({
		where: { id: threadId, userId },
		select: { id: true, title: true, slug: true, description: true }
	});
	if (!thread) return null;
	const [items, notes, decisions] = await Promise.all([
		roadItems(userId, threadId),
		db.item.findMany({
			where: { userId, threadId, type: 'NOTE', parentId: null },
			orderBy: { createdAt: 'asc' },
			take: 200,
			select: { id: true, body: true, tags: true }
		}),
		db.decision.findMany({
			where: { userId, threadId, status: 'ACTIVE' },
			orderBy: { decidedAt: 'asc' },
			take: 100,
			select: { id: true, title: true, decision: true, reasoning: true }
		})
	]);
	return {
		thread,
		stops: items.map((i) => ({
			id: i.id,
			body: i.body,
			day: i.day ? dateToDay(i.day) : null,
			steps: i.children.filter((c) => c.type === 'TODO').map((c) => c.body)
		})),
		notes,
		decisions
	};
}

export async function publishState(userId: string, threadId: string) {
	const [row, last] = await Promise.all([
		db.publishedRoad.findFirst({ where: { threadId, userId } }),
		db.publishedRoad.findFirst({
			where: { userId },
			orderBy: { updatedAt: 'desc' },
			select: { choices: true }
		})
	]);
	const live = !!row?.live;
	return {
		choices: choicesSchema.safeParse(row?.choices).data ?? null,
		/** the public name used last time */
		author: choicesSchema.safeParse(last?.choices).data?.author ?? '',
		slug: live ? (row?.slug ?? null) : null,
		changed: live && stampOf(row?.live) !== stampOf(row?.draft)
	};
}

/** The draft as a page. Null if there's no such draft of this user's. */
export async function draftPage(userId: string, threadId: string) {
	const row = await db.publishedRoad.findFirst({ where: { threadId, userId } });
	const page = readPage(row?.draft);
	if (!row || !page) return null;
	return {
		page,
		stamp: stampOf(row.draft),
		live: !!row.live,
		same: !!row.live && stampOf(row.live) === stampOf(row.draft)
	};
}

export async function saveDraft(
	userId: string,
	threadId: string,
	choices: Choices
): Promise<string | null> {
	const material = await publishMaterial(userId, threadId);
	if (!material) return 'Project not found';
	const draft = makePage(material, choices);
	if (!draft.stops.length) return 'Include at least one stop';
	await db.publishedRoad.upsert({
		where: { threadId },
		create: { userId, threadId, choices, draft },
		update: { choices, draft }
	});
	return null;
}

async function freeSlug(title: string) {
	const base = slugify(title).replace(/^thread$/, 'roadmap');
	for (let i = 1; ; i++) {
		const slug = i === 1 ? base : `${base}-${i}`;
		if (!(await db.publishedRoad.count({ where: { slug } }))) return slug;
	}
}

/** Makes the draft public, if it's still the one that was looked at. */
export async function publishDraft(userId: string, threadId: string, stamp: string) {
	const row = await db.publishedRoad.findFirst({ where: { threadId, userId } });
	const page = readPage(row?.draft);
	if (!row || !page || stampOf(row.draft) !== stamp) return false;
	// the address stays the same from then on, so links to it keep working
	const slug = row.slug ?? (await freeSlug(page.title));
	const { count } = await db.publishedRoad.updateMany({
		where: { id: row.id, updatedAt: row.updatedAt },
		data: { slug, live: page, publishedAt: row.live ? row.publishedAt : new Date() }
	});
	return count > 0;
}

export async function unpublish(userId: string, threadId: string) {
	const { count } = await db.publishedRoad.updateMany({
		where: { threadId, userId },
		data: { live: Prisma.DbNull, publishedAt: null }
	});
	return count > 0;
}

/** What anyone may read: the frozen copy and nothing else. */
export async function publicRoad(slug: string) {
	const row = await db.publishedRoad.findUnique({
		where: { slug },
		select: { live: true, publishedAt: true }
	});
	const page = readPage(row?.live);
	return page && { page, publishedAt: row?.publishedAt ?? null };
}

/** A file on a public page, if the page shows it and it's the author's own. */
export async function publicFile(slug: string, id: string) {
	const row = await db.publishedRoad.findUnique({
		where: { slug },
		select: { live: true, userId: true }
	});
	if (!row?.live || !JSON.stringify(row.live).includes(`/files/${id}`)) return null;
	return db.attachment.findFirst({
		where: { id, userId: row.userId },
		select: { name: true, mime: true, data: true }
	});
}
