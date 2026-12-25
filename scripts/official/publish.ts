import { randomBytes } from 'node:crypto';
import { APP_URL, DATABASE_URL } from '$app/env/private';
import { ownRoadSchema } from '#lib/schemas/own-road.js';
import { hashPassword } from '#lib/server/auth/password.js';
import { makeResetLink } from '#lib/server/auth/reset.js';
import { db } from '#lib/server/db/client.js';
import {
	draftPage,
	publishDraft,
	publishMaterial,
	saveDraft
} from '#lib/server/repositories/published.js';
import { createRoad } from '#lib/server/repositories/roadmaps.js';
import { linesOf, ROADS, type OfficialRoad } from './roads.js';

export async function publishOfficial(email: string) {
	const { host, pathname } = new URL(DATABASE_URL);
	console.log(`Database: ${pathname.slice(1)} on ${host}`);
	const app = (APP_URL ?? 'http://localhost:5173').replace(/\/$/, '');

	const taken = await db.user.findUnique({ where: { email } });
	// somebody's account is never turned into Sketchroad's
	if (taken && !taken.official)
		throw new Error(`${email} belongs to an ordinary account. Use an address without one.`);
	const other = await db.user.findFirst({ where: { official: true, email: { not: email } } });
	if (other) throw new Error(`Sketchroad's own account is there already: ${other.email}`);
	const user =
		taken ??
		(await db.user.create({
			data: {
				email,
				name: 'Sketchroad',
				official: true,
				// nobody knows this one: the link below sets the real one
				passwordHash: await hashPassword(randomBytes(32).toString('base64url'))
			}
		}));

	// Explore shows the newest first, so the first of the list goes last
	for (const road of ROADS.toReversed()) console.log(await publish(user.id, road, app));
	if (!taken)
		console.log(
			`\nThe account is ${email}. Choose its password within an hour:\n${app}${await makeResetLink(user.id)}`
		);
}

async function publish(userId: string, road: OfficialRoad, app: string) {
	const there = await db.thread.findFirst({
		where: { userId, title: road.title },
		select: { published: { select: { slug: true } }, id: true }
	});
	if (there?.published?.slug) return `  is there   ${app}/r/${there.published.slug}`;
	let threadId = there?.id;
	if (!threadId) {
		const parsed = ownRoadSchema.parse({
			title: road.title,
			description: road.about,
			category: road.category,
			threadId: '',
			version: '',
			lines: linesOf(road)
		});
		const made = await createRoad(userId, parsed);
		if ('error' in made) throw new Error(`${road.title}: ${made.error}`);
		const row = await db.roadmap.findUniqueOrThrow({ where: { id: made.id } });
		threadId = row.threadId;
	}
	const material = await publishMaterial(userId, threadId);
	const problem = await saveDraft(userId, threadId, {
		title: road.title,
		author: 'Sketchroad',
		intro: road.intro,
		category: road.category,
		dates: false,
		stops: (material?.stops ?? []).map((s) => ({ id: s.id, on: true, steps: true, note: null })),
		notes: [],
		decisions: [],
		listed: true
	});
	if (problem) throw new Error(`${road.title}: ${problem}`);
	const draft = await draftPage(userId, threadId);
	if (!draft || !(await publishDraft(userId, threadId, draft.stamp)))
		throw new Error(`${road.title}: could not be published`);
	const { slug } = await db.publishedRoad.findUniqueOrThrow({ where: { threadId } });
	return `  published  ${app}/r/${slug}`;
}
