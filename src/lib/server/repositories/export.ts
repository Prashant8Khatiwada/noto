import { articleOf, FREE, wordsOf, type Answer } from '#lib/journal.js';
import { db } from '#lib/server/db/client.js';
import { dateToDay } from '#lib/utils/day.js';

// Everything a user has written, for "Download your data". Never includes
// passwords, sessions or the AI key.

/** A page written freely keeps its headings, lists and pictures. */
function journalText(answers: Answer[], stop: string) {
	const page = articleOf(answers, stop);
	const free = page.parts.find((p) => p.ask === FREE);
	return free ? `### ${page.title}\n\n${free.text}` : wordsOf(page);
}

export async function exportData(userId: string) {
	const [
		user,
		projects,
		items,
		decisions,
		events,
		published,
		chats,
		roadmaps,
		activity,
		journal,
		streakDays,
		quizResults,
		readMarks,
		readTimes,
		readFinishes
	] = await Promise.all([
		db.user.findUniqueOrThrow({
			where: { id: userId },
			select: { name: true, email: true, createdAt: true }
		}),
		db.thread.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: {
				id: true,
				title: true,
				slug: true,
				description: true,
				status: true,
				roadOnly: true,
				nextStep: true,
				lastActivityAt: true,
				createdAt: true
			}
		}),
		db.item.findMany({
			where: { userId },
			orderBy: [{ createdAt: 'asc' }, { position: 'asc' }],
			select: {
				id: true,
				threadId: true,
				parentId: true,
				position: true,
				type: true,
				status: true,
				body: true,
				tags: true,
				nodeId: true,
				onSteps: { select: { nodeId: true } },
				color: true,
				day: true,
				resolution: true,
				closedAt: true,
				closedByDecisionId: true,
				createdAt: true
			}
		}),
		db.decision.findMany({
			where: { userId },
			orderBy: { decidedAt: 'asc' },
			select: {
				id: true,
				threadId: true,
				title: true,
				decision: true,
				reasoning: true,
				context: true,
				alternatives: true,
				consequences: true,
				status: true,
				decidedAt: true,
				revisitAt: true,
				reversedAt: true,
				supersededById: true
			}
		}),
		db.threadEvent.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: { threadId: true, type: true, text: true, createdAt: true }
		}),
		db.publishedRoad.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: { threadId: true, slug: true, draft: true, live: true, publishedAt: true }
		}),
		db.chat.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: { title: true, messages: true, createdAt: true }
		}),
		db.roadmap.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: {
				id: true,
				threadId: true,
				thread: { select: { title: true } },
				fromSlug: true,
				fromAuthor: true,
				createdAt: true,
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
						quiz: true,
						quizMust: true
					}
				}
			}
		}),
		db.activity.findMany({
			where: { userId },
			orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
			select: {
				what: true,
				did: true,
				title: true,
				detail: true,
				threadId: true,
				place: true,
				createdAt: true
			}
		}),
		db.journalPage.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: {
				roadmapId: true,
				road: true,
				stop: true,
				answers: true,
				photoId: true,
				points: true,
				createdAt: true
			}
		}),
		db.streakDay.findMany({
			where: { userId },
			orderBy: { day: 'asc' },
			select: { day: true, moved: true, restored: true }
		}),
		db.quizResult.findMany({
			where: { userId },
			orderBy: { createdAt: 'asc' },
			select: {
				roadmapId: true,
				nodeId: true,
				answers: true,
				points: true,
				passedAt: true,
				createdAt: true
			}
		}),
		db.readMark.findMany({
			where: { userId },
			orderBy: [{ doc: 'asc' }, { start: 'asc' }],
			select: {
				doc: true,
				title: true,
				kind: true,
				quote: true,
				color: true,
				note: true,
				createdAt: true
			}
		}),
		db.readTime.findMany({
			where: { userId },
			orderBy: { day: 'asc' },
			select: { doc: true, title: true, day: true, seconds: true }
		}),
		db.readFinish.findMany({
			where: { userId },
			orderBy: { finishedAt: 'asc' },
			select: { doc: true, title: true, seconds: true, finishedAt: true }
		})
	]);
	return {
		exportedAt: new Date().toISOString(),
		format: 'sketchroad-export-1',
		user,
		projects,
		items: items.map(({ onSteps, ...i }) => ({
			...i,
			/** the lines of a road a note is to be read for */
			attachedTo: onSteps.map((s) => s.nodeId),
			day: i.day ? dateToDay(i.day) : null
		})),
		decisions,
		events,
		published,
		chats,
		roadmaps: roadmaps.map(({ thread, ...r }) => ({ ...r, title: thread.title })),
		activity,
		journal,
		quizResults,
		readMarks,
		finishedReading: readFinishes,
		readingTime: readTimes.map((t) => ({ ...t, day: dateToDay(t.day) })),
		streakDays: streakDays.map((d) => ({ ...d, day: dateToDay(d.day) }))
	};
}

type Export = Awaited<ReturnType<typeof exportData>>;
type ExportItem = Export['items'][number];

const date = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '');

/** One readable Markdown file: projects with their lines, loose notes, then decisions. */
export function toMarkdown(data: Export): string {
	const out: string[] = [
		`# Sketchroad export`,
		``,
		`${data.user.email} · ${date(data.exportedAt)}`,
		``
	];
	const children = new Map<string, ExportItem[]>();
	for (const i of data.items)
		if (i.parentId) children.set(i.parentId, [...(children.get(i.parentId) ?? []), i]);

	const line = (i: ExportItem) => {
		const mark =
			i.type === 'TODO'
				? i.status === 'DONE'
					? '- [x] '
					: i.status === 'DROPPED'
						? '- [-] '
						: '- [ ] '
				: i.type === 'LOOP'
					? i.status === 'OPEN'
						? '- ? '
						: '- ✓ '
					: '- ';
		const [first, ...rest] = i.body.split('\n');
		const meta = [i.day ?? 'someday', i.resolution && `outcome: ${i.resolution}`]
			.filter(Boolean)
			.join(' · ');
		const lines = [`${mark}${first}  _(${meta})_`, ...rest.map((r) => `  ${r}`)];
		for (const c of children.get(i.id) ?? []) {
			const sub = c.type === 'TODO' ? (c.status === 'DONE' ? '[x] ' : '[ ] ') : '';
			lines.push(`  - ${sub}${c.body.replaceAll('\n', '\n    ')}`);
		}
		return lines.join('\n');
	};

	const top = data.items.filter((i) => !i.parentId);
	out.push(`## Projects`, ``);
	for (const p of data.projects.filter((p) => !p.roadOnly)) {
		out.push(`### ${p.title}`, ``);
		if (p.description) out.push(p.description, ``);
		if (p.nextStep) out.push(`**Next step:** ${p.nextStep}`, ``);
		const lines = top.filter((i) => i.threadId === p.id);
		out.push(...(lines.length ? lines.map(line) : ['_Nothing written yet._']), ``);
	}
	const loose = top.filter((i) => !i.threadId);
	if (loose.length) out.push(`## Not in a project`, ``, ...loose.map(line), ``);

	if (data.roadmaps.length) out.push(`## Roadmaps`, ``);
	for (const r of data.roadmaps) {
		out.push(`### ${r.title}`, ``);
		const depth = new Map<string, number>();
		for (const n of r.nodes) {
			const level = n.parentId ? (depth.get(n.parentId) ?? 0) + 1 : 0;
			depth.set(n.id, level);
			const pad = '  '.repeat(level);
			out.push(`${pad}- [${n.done ? 'x' : ' '}] ${n.title}${n.url && ` ${n.url}`}`);
			if (n.note) out.push(...n.note.split('\n').map((l) => `${pad}  ${l}`));
		}
		out.push(``);
	}

	if (data.journal.length) out.push(`## Journal`, ``);
	for (const p of data.journal)
		out.push(
			`_${date(p.createdAt)} · ${p.road} · ${p.stop}_`,
			``,
			journalText(p.answers as Answer[], p.stop),
			``
		);

	if (data.decisions.length) {
		const titles = new Map(data.projects.map((p) => [p.id, p.title]));
		out.push(`## Decisions`, ``);
		for (const d of data.decisions) {
			out.push(`### ${d.title}`, ``);
			const facts = [
				`Decided ${date(d.decidedAt)}`,
				d.status !== 'ACTIVE' && d.status.toLowerCase(),
				d.threadId && titles.get(d.threadId),
				d.revisitAt && `revisit ${date(d.revisitAt)}`
			].filter(Boolean);
			out.push(
				`_${facts.join(' · ')}_`,
				``,
				`**Decision:** ${d.decision}`,
				``,
				`**Why:** ${d.reasoning}`,
				``
			);
			if (d.context) out.push(`**Context:** ${d.context}`, ``);
			if (d.alternatives) out.push(`**Rejected options:** ${d.alternatives}`, ``);
			if (d.consequences) out.push(`**How it turned out:** ${d.consequences}`, ``);
		}
	}
	return out.join('\n');
}
