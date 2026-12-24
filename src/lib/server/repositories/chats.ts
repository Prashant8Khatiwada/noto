import { z } from 'zod';
import { messageSchema, type ChatMessage } from '#lib/chat.js';
import { noteLabel } from '#lib/reference.js';
import type { Passage } from '#lib/server/ai/passages.js';
import { db } from '#lib/server/db/client.js';
import { dateToDay } from '#lib/utils/day.js';

const readMessages = (json: unknown): ChatMessage[] => z.array(messageSchema).catch([]).parse(json);

export function listChats(userId: string) {
	return db.chat.findMany({
		where: { userId },
		orderBy: { updatedAt: 'desc' },
		take: 50,
		select: { id: true, title: true, updatedAt: true }
	});
}

export async function getChat(userId: string, id: string) {
	const chat = await db.chat.findFirst({ where: { id, userId } });
	return chat && { id: chat.id, title: chat.title, messages: readMessages(chat.messages) };
}

/** Adds a question and its answer; the first pair makes the chat. */
export async function addToChat(userId: string, id: string, pair: [ChatMessage, ChatMessage]) {
	await db.$transaction(async (tx) => {
		const chat = await tx.chat.findUnique({ where: { id } });
		if (chat && chat.userId !== userId) return;
		const messages = [...readMessages(chat?.messages ?? []), ...pair];
		if (chat) await tx.chat.update({ where: { id }, data: { messages } });
		else {
			const title = pair[0].text.replace(/\s+/g, ' ').trim().slice(0, 90);
			await tx.chat.create({ data: { id, userId, title, messages } });
		}
	});
}

export async function deleteChat(userId: string, id: string) {
	return (await db.chat.deleteMany({ where: { id, userId } })).count > 0;
}

/** Everything the user wrote, as passages a question can be answered from. */
export async function passages(userId: string): Promise<Passage[]> {
	const thread = { select: { title: true } };
	const [items, decisions, projects] = await Promise.all([
		db.item.findMany({
			where: { userId, parentId: null },
			orderBy: { createdAt: 'desc' },
			take: 3000,
			select: {
				type: true,
				status: true,
				body: true,
				day: true,
				node: {
					select: { note: true, children: { select: { title: true, url: true, note: true } } }
				},
				resolution: true,
				createdAt: true,
				closedAt: true,
				thread,
				children: {
					orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
					select: { type: true, status: true, body: true }
				}
			}
		}),
		db.decision.findMany({ where: { userId }, include: { thread } }),
		db.thread.findMany({ where: { userId } })
	]);
	const iso = (d: Date) => d.toISOString().slice(0, 10);
	const inProject = (t: { title: string } | null) => (t ? `, project "${t.title}"` : '');
	const kinds = { NOTE: 'note', TODO: 'todo', LOOP: 'question' } as const;
	const names = { NOTE: 'Note', TODO: 'To-do', LOOP: 'Question' };

	return [
		...projects.map((t) => ({
			source: { kind: 'project' as const, title: t.title, href: `/projects/${t.slug}` },
			label: `Project, ${t.status.toLowerCase()}`,
			text: [t.title, t.description, t.nextStep && `Next step: ${t.nextStep}`]
				.filter(Boolean)
				.join('\n'),
			at: t.lastActivityAt,
			open: t.status === 'ACTIVE'
		})),
		...decisions.map((d) => ({
			source: { kind: 'decision' as const, title: d.title, href: `/decisions/${d.id}` },
			label: `Decision, ${d.status.toLowerCase()}, ${iso(d.decidedAt)}${inProject(d.thread)}`,
			text: [
				d.title,
				`Decided: ${d.decision}`,
				`Why: ${d.reasoning}`,
				d.context && `Context: ${d.context}`,
				d.alternatives && `Not chosen: ${d.alternatives}`,
				d.consequences && `How it turned out: ${d.consequences}`,
				d.revisitAt && `Look at it again on ${iso(d.revisitAt)}`
			]
				.filter(Boolean)
				.join('\n'),
			at: d.decidedAt,
			open: d.status === 'ACTIVE'
		})),
		...items.map((i) => {
			const state =
				i.type === 'NOTE'
					? ''
					: i.status === 'OPEN'
						? ', open'
						: `, ${i.type === 'LOOP' && i.status === 'DONE' ? 'answered' : i.status!.toLowerCase()}${i.closedAt ? ` ${iso(i.closedAt)}` : ''}`;
			// search finds the line by how it begins
			const start = i.body.split('\n')[0].slice(0, 60).trim();
			return {
				source: {
					kind: kinds[i.type],
					title: noteLabel(i.body).slice(0, 120),
					href: `/knowledge?q=${encodeURIComponent(start)}`
				},
				label: `${names[i.type]}${state}, written ${iso(i.createdAt)}${i.day && i.type !== 'NOTE' ? `, for ${dateToDay(i.day)}` : ''}${i.node ? ', on the roadmap' : ''}${inProject(i.thread)}`,
				text: [
					i.body,
					// what's written on its page on the roadmap
					i.node && !i.body.includes(i.node.note) && i.node.note,
					...(i.node?.children ?? [])
						.filter((c) => c.note || c.url)
						.map((c) => [c.title, c.url, c.note].filter(Boolean).join(' ')),
					...i.children.map((c) =>
						c.type === 'TODO' ? `- [${c.status === 'DONE' ? 'x' : ' '}] ${c.body}` : `> ${c.body}`
					),
					i.resolution && `${i.type === 'LOOP' ? 'Answer' : 'Outcome'}: ${i.resolution}`
				]
					.filter(Boolean)
					.join('\n'),
				at: i.closedAt ?? i.createdAt,
				open: i.status === 'OPEN'
			};
		})
	];
}
