import { APP_URL } from '$app/env/private';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { dayLabel, dayToDate, type Day } from '#lib/utils/day.js';

// The daily digest: what's on today, what slipped, and decisions to look at again.

type Line = { body: string; type: string; day: Date | null; project: string | null };

export async function buildDigest(userId: string, today: Day) {
	const lineSelect = {
		body: true,
		type: true,
		day: true,
		thread: { select: { title: true } }
	} as const;
	const open = {
		userId,
		parentId: null,
		status: 'OPEN',
		type: { in: ['TODO', 'LOOP'] }
	} satisfies Prisma.ItemWhereInput;
	const [dueToday, overdue, revisit] = await Promise.all([
		db.item.findMany({
			where: { ...open, day: dayToDate(today) },
			orderBy: { createdAt: 'asc' },
			take: 30,
			select: lineSelect
		}),
		db.item.findMany({
			where: { ...open, day: { lt: dayToDate(today) } },
			orderBy: [{ day: 'asc' }, { createdAt: 'asc' }],
			take: 30,
			select: lineSelect
		}),
		db.decision.findMany({
			where: { userId, status: 'ACTIVE', revisitAt: { lte: new Date() } },
			orderBy: { revisitAt: 'asc' },
			take: 10,
			select: { title: true }
		})
	]);
	const flat = (rows: typeof dueToday): Line[] =>
		rows.map((r) => ({ body: r.body, type: r.type, day: r.day, project: r.thread?.title ?? null }));
	return { today, dueToday: flat(dueToday), overdue: flat(overdue), revisit };
}

export type Digest = Awaited<ReturnType<typeof buildDigest>>;

export const isEmpty = (d: Digest) => !d.dueToday.length && !d.overdue.length && !d.revisit.length;

const esc = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
	);
// first line only, without Markdown marks, kept short
const short = (s: string) => {
	const first = s
		.split('\n')[0]
		.replace(/^#{1,3}\s+/, '')
		.replace(/[*_`]/g, '');
	return first.length > 140 ? `${first.slice(0, 137)}…` : first;
};

export function renderDigest(d: Digest, name: string | null) {
	const url = APP_URL ?? '';
	const count = d.dueToday.length + d.overdue.length;
	const subject =
		count === 0 && d.revisit.length
			? `${d.revisit.length} decision${d.revisit.length === 1 ? '' : 's'} to look at again`
			: `${count} thing${count === 1 ? '' : 's'} for today`;
	const mark = (l: Line) => (l.type === 'LOOP' ? '?' : '☐');
	const meta = (l: Line) =>
		[
			l.day &&
				l.day.toISOString().slice(0, 10) !== d.today &&
				dayLabel(l.day.toISOString().slice(0, 10), d.today),
			l.project
		]
			.filter(Boolean)
			.join(' · ');
	const sections: [string, Line[]][] = [
		['Today', d.dueToday],
		['Still open from before', d.overdue]
	];

	const text = [
		`Good morning${name ? `, ${name}` : ''}.`,
		'',
		...sections.flatMap(([title, lines]) =>
			lines.length
				? [
						title,
						...lines.map((l) => `  ${mark(l)} ${short(l.body)}${meta(l) ? ` (${meta(l)})` : ''}`),
						''
					]
				: []
		),
		...(d.revisit.length
			? ['Decisions to look at again', ...d.revisit.map((r) => `  • ${short(r.title)}`), '']
			: []),
		url ? `Open Sketchroad: ${url}/today` : '',
		'You get this because the daily digest is on in Settings → Reminders.'
	].join('\n');

	const li = (l: Line) =>
		`<li style="margin:0 0 6px">${mark(l)} ${esc(short(l.body))}${meta(l) ? ` <span style="color:#6b7280;font-size:13px">· ${esc(meta(l))}</span>` : ''}</li>`;
	const block = (title: string, items: string[]) =>
		items.length
			? `<h2 style="font-size:14px;margin:20px 0 8px;color:#111827">${esc(title)}</h2><ul style="padding-left:4px;list-style:none;margin:0">${items.join('')}</ul>`
			: '';
	const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
<p style="margin:0 0 4px">Good morning${name ? `, ${esc(name)}` : ''}.</p>
<p style="margin:0;color:#6b7280">${esc(subject)}.</p>
${sections.map(([t, lines]) => block(t, lines.map(li))).join('')}
${block(
	'Decisions to look at again',
	d.revisit.map((r) => `<li style="margin:0 0 6px">• ${esc(short(r.title))}</li>`)
)}
${url ? `<p style="margin:24px 0"><a href="${esc(url)}/today" style="background:#2563eb;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none">Open Sketchroad</a></p>` : ''}
<p style="color:#9ca3af;font-size:12px;margin-top:24px">You get this because the daily digest is on in Settings → Reminders.</p>
</body></html>`;
	return { subject, text, html };
}
