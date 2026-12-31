import { createHash } from 'node:crypto';
import { readCategory } from '#lib/categories.js';
import {
	choicesSchema,
	isOurName,
	makePage,
	roadPageSchema,
	type Choices
} from '#lib/published.js';
import { linesOfPage } from '#lib/road-draft.js';
import { ownRoadSchema } from '#lib/schemas/own-road.js';
import { db } from '#lib/server/db/client.js';
import { Prisma } from '#lib/server/generated/prisma/client.js';
import { dateToDay } from '#lib/utils/day.js';
import { slugify } from '#lib/utils/slug.js';
import { saveAttachment } from './attachments.js';
import { record } from './activity.js';
import { createRoad, projectRoad } from './roadmaps.js';
import { quizzesIn, type Quizzes } from './quiz.js';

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
		select: { id: true, title: true, slug: true, description: true, category: true }
	});
	if (!thread) return null;
	const [road, notes, decisions] = await Promise.all([
		projectRoad(userId, threadId),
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
	const quizzes: Quizzes = road ? await quizzesIn(userId, road.id) : {};
	return {
		thread,
		road: road?.id ?? null,
		stops: (road?.stages ?? []).map((s) => ({
			// the to-do's id, which stays the same when the road is drawn again
			id: s.item?.id ?? s.id,
			label: s.label,
			title: s.title,
			icon: s.icon,
			day: s.item?.day ? dateToDay(s.item.day) : null,
			note: s.note,
			parts: s.children.flatMap((c) =>
				[c, ...c.children].map(({ kind, title, url, note }, i) => ({
					level: i ? 2 : 1,
					kind,
					title,
					url,
					note
				}))
			),
			quiz: quizzes[s.id]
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
		/** what readers get now, to compare the page on the screen with */
		live: live ? JSON.stringify(readPage(row?.live)) : '',
		listed: !!row?.listed,
		/** several people reported it, so Explore doesn't show it */
		hidden: !!row?.hiddenAt,
		version: row?.updatedAt.getTime() ?? 0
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
	choices: Choices,
	/** the page as it was on the screen; if the project changed since, nothing is saved */
	seen?: string
): Promise<string | null> {
	const material = await publishMaterial(userId, threadId);
	if (!material) return 'Project not found';
	if (isOurName(choices.author)) {
		const user = await db.user.findUnique({ where: { id: userId }, select: { official: true } });
		if (!user?.official) return 'That name is Sketchroad’s own. Choose another one.';
	}
	const draft = makePage(material, choices);
	if (!draft.stops.length) return 'Include at least one stop';
	if (seen !== undefined && seen !== JSON.stringify(draft))
		return 'The project changed in the meantime. Reload the page and look at it once more.';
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
		data: {
			slug,
			live: page,
			listed: choicesSchema.safeParse(row.choices).data?.listed ?? false,
			publishedAt: row.live ? row.publishedAt : new Date()
		}
	});
	if (count)
		await record(db, userId, {
			what: 'roadmap',
			did: 'published',
			title: page.title,
			threadId,
			refId: row.id
		});
	return count > 0;
}

export async function unpublish(userId: string, threadId: string) {
	const row = await db.publishedRoad.findFirst({
		where: { threadId, userId },
		select: { id: true, thread: { select: { title: true } } }
	});
	if (!row) return false;
	await db.publishedRoad.update({
		where: { id: row.id },
		data: { live: Prisma.DbNull, publishedAt: null }
	});
	const { title } = row.thread;
	await record(db, userId, { what: 'roadmap', did: 'unpublished', title, threadId, refId: row.id });
	return true;
}

/** What anyone may read: the frozen copy and nothing else. */
export async function publicRoad(slug: string) {
	const row = await db.publishedRoad.findUnique({
		where: { slug },
		select: { live: true, publishedAt: true, user: { select: { official: true } } }
	});
	const page = readPage(row?.live);
	return page && { page, publishedAt: row?.publishedAt ?? null, official: !!row?.user.official };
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

/** What the page is to someone signed in: their own, one they have a copy of, or neither. */
export async function readerOf(slug: string, userId: string) {
	const [road, copy] = await Promise.all([
		db.publishedRoad.findFirst({ where: { slug, userId }, select: { threadId: true } }),
		db.roadmap.findFirst({
			where: { userId, fromSlug: slug },
			orderBy: { createdAt: 'desc' },
			select: { id: true }
		})
	]);
	return { project: road?.threadId ?? null, copy: copy?.id ?? null };
}

/** Adds a public roadmap to someone's own, with what they ticked and its pictures. */
export async function copyRoad(
	userId: string,
	slug: string,
	want: { title: string; threadId: string; ticked: string[] }
): Promise<{ id: string } | { error: string }> {
	const road = await publicRoad(slug);
	if (!road) return { error: 'This roadmap is not public any more' };
	const { description, lines, done } = linesOfPage(road.page, want.ticked);
	const parsed = ownRoadSchema.safeParse({
		title: want.title,
		description,
		category: readCategory(road.page.category) || undefined,
		threadId: want.threadId,
		version: '',
		lines
	});
	if (!parsed.success) return { error: parsed.error.issues[0].message };
	if (want.threadId) {
		const project = await db.thread.findFirst({
			where: { id: want.threadId, userId },
			select: { roadmap: { select: { id: true } } }
		});
		if (!project) return { error: 'Project not found' };
		if (project.roadmap) return { error: 'That project has a roadmap already' };
	}
	// the author's files stay theirs: the copy gets its own
	const ids = new Set(JSON.stringify(lines).match(/(?<=\/files\/)[0-9a-f-]{36}/g));
	const files = new Map<string, string>();
	for (const id of [...ids].slice(0, 40)) {
		const file = await publicFile(slug, id);
		if (!file) continue;
		const body = new File([new Uint8Array(file.data)], file.name, { type: file.mime });
		const saved = await saveAttachment(userId, body);
		if (saved.ok) files.set(id, saved.id);
	}
	for (const l of parsed.data.lines)
		l.note = l.note.replace(
			/!?\[([^\]\n]*)\]\(\/files\/([0-9a-f-]{36})\)/g,
			(all: string, label: string, id: string) => {
				const own = files.get(id);
				return own ? all.replace(id, own) : label;
			}
		);
	const made = await createRoad(userId, parsed.data, {
		done,
		fromSlug: slug,
		fromAuthor: road.page.author
	});
	return 'error' in made ? { error: 'Project not found' } : made;
}

/** Which of one's projects have a public roadmap. */
export async function publishedThreads(userId: string) {
	const rows = await db.publishedRoad.findMany({
		where: { userId, live: { not: Prisma.AnyNull } },
		select: { threadId: true }
	});
	return rows.map((r) => r.threadId);
}
