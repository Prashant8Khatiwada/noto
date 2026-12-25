import { readCategory, type CategoryId } from '#lib/categories.js';
import { choicesSchema, roadPageSchema, type RoadPage } from '#lib/published.js';
import { db } from '#lib/server/db/client.js';

/** So many different people have to report a road before Explore drops it. */
const ENOUGH = 3;
export const PAGE = 24;

export type ExploreQuery = {
	q: string;
	about: CategoryId | '';
	sort: 'new' | 'taken';
	show: number;
};

/** What the address asks for; anything odd is the usual. */
export function readExplore(url: URL): ExploreQuery {
	const show = Number(url.searchParams.get('show'));
	return {
		q: (url.searchParams.get('q') ?? '').replaceAll('\0', '').trim().slice(0, 100),
		about: readCategory(url.searchParams.get('about')),
		sort: url.searchParams.get('sort') === 'taken' ? 'taken' : 'new',
		show: Number.isInteger(show) ? Math.min(Math.max(show, PAGE), 400) : PAGE
	};
}

/** Public roads whose authors want them found. Nothing about the author but the name on the page. */
export async function exploreRoads({ q, about, sort, show }: ExploreQuery, viewer?: string) {
	const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
	const rows = await db.$queryRaw<
		{ slug: string; live: unknown; taken: number; official: boolean }[]
	>`
		select p.slug, p.live, u.official, (
			select count(distinct r."userId")::int from "Roadmap" r
			where r."fromSlug" = p.slug and r."userId" <> p."userId"
		) as taken
		from "PublishedRoad" p join "User" u on u.id = p."userId"
		where p.listed and p."hiddenAt" is null and p.slug is not null
			and jsonb_typeof(p.live) = 'object'
			and (${about} = '' or p.live->>'category' = ${about})
			and (
				${q} = '' or p.live->>'title' ilike ${like} or p.live->>'author' ilike ${like}
				or exists (
					select 1 from jsonb_array_elements(p.live->'stops') s where s->>'title' ilike ${like}
				)
			)
		order by (case when ${sort} = 'taken' then (
			select count(distinct r."userId") from "Roadmap" r
			where r."fromSlug" = p.slug and r."userId" <> p."userId"
		) end) desc nulls last, p."publishedAt" desc nulls last, p.id
		limit ${show + 1}`;
	const roads = rows.slice(0, show).flatMap((r) => {
		const page = roadPageSchema.safeParse(r.live).data;
		return page ? [{ slug: r.slug, taken: r.taken, official: r.official, ...brief(page) }] : [];
	});
	// which of them are the viewer's own, or in their roadmaps already
	const slugs = roads.map((r) => r.slug);
	const [own, copies] = viewer
		? await Promise.all([
				db.publishedRoad.findMany({
					where: { userId: viewer, slug: { in: slugs } },
					select: { slug: true, threadId: true }
				}),
				db.roadmap.findMany({
					where: { userId: viewer, fromSlug: { in: slugs } },
					orderBy: { createdAt: 'desc' },
					select: { id: true, fromSlug: true }
				})
			])
		: [[], []];
	return {
		roads: roads.map((r) => ({
			...r,
			project: own.find((o) => o.slug === r.slug)?.threadId ?? null,
			copy: copies.find((c) => c.fromSlug === r.slug)?.id ?? null
		})),
		more: rows.length > show
	};
}
export type ExploreRoad = Awaited<ReturnType<typeof exploreRoads>>['roads'][number];

/** Every road in Explore, for search engines. */
export const listedRoads = () =>
	db.publishedRoad.findMany({
		where: { listed: true, hiddenAt: null, slug: { not: null } },
		orderBy: { updatedAt: 'desc' },
		take: 5000,
		select: { slug: true, updatedAt: true }
	});

/** Its author takes it out of Explore. Its page stays, and publishing again doesn't undo it. */
export async function unlistRoad(userId: string, threadId: string) {
	return db.$transaction(async (tx) => {
		const road = await tx.publishedRoad.findFirst({
			where: { threadId, userId },
			select: { id: true, choices: true }
		});
		if (!road) return false;
		const choices = choicesSchema.safeParse(road.choices).data;
		await tx.publishedRoad.update({
			where: { id: road.id },
			data: { listed: false, ...(choices && { choices: { ...choices, listed: false } }) }
		});
		return true;
	});
}

/** Only what the list shows, not every page of every road. */
const brief = (p: RoadPage) => ({
	title: p.title,
	author: p.author,
	category: readCategory(p.category),
	stops: p.stops.map((s) => ({ ...s, note: '', steps: [], more: undefined, links: [] }))
});

/** One report each; saying it again changes the reason. */
export async function reportRoad(userId: string, slug: string, reason: string) {
	return db.$transaction(async (tx) => {
		const road = await tx.publishedRoad.findUnique({
			where: { slug },
			select: { id: true, userId: true, live: true, hiddenAt: true }
		});
		if (!road?.live || road.userId === userId) return false;
		const key = { roadId: road.id, userId };
		await tx.roadReport.upsert({
			where: { roadId_userId: key },
			create: { ...key, reason },
			update: { reason }
		});
		if (!road.hiddenAt && (await tx.roadReport.count({ where: { roadId: road.id } })) >= ENOUGH)
			await tx.publishedRoad.update({ where: { id: road.id }, data: { hiddenAt: new Date() } });
		return true;
	});
}
