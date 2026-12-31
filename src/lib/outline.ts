// A roadmap written as a list with levels: stops, what's in them, parts of those.
// This file is that list, and what counts as done: its lines are to-dos in its project.

export const MAX_LEVEL = 2;
export const MAX_LINES = 500;

export type Line = { level: number; title: string; note: string };

/** No line more than one level under the one above it, and the first at the edge. */
export function fit<T extends { level: number }>(lines: T[]): T[] {
	let above = -1;
	return lines.map((l) => {
		above = Math.max(0, Math.min(l.level, above + 1, MAX_LEVEL));
		return above === l.level ? l : { ...l, level: above };
	});
}

/** Where a line's own part of the list ends: the first line after it that isn't under it. */
export function blockEnd(lines: { level: number }[], at: number): number {
	let end = at + 1;
	while (end < lines.length && lines[end].level > lines[at].level) end++;
	return end;
}

/** A list pasted from anywhere: headings, bullets, numbers, boxes or only indents. */
export function parseOutline(text: string): Line[] {
	const open: number[] = [];
	const out: Line[] = [];
	for (const raw of text.replace(/\t/g, '    ').split(/\r?\n/)) {
		const m = /^(\s*)(?:(#{1,6})\s+)?((?:[-*+•]|\d+[.)])\s+)?(?:\[[ x]?\]\s+)?(.*)$/i.exec(raw);
		const title = m?.[4].replace(/\*\*|__/g, '').trim();
		if (!m || !title || /^[-*_=]{3,}$/.test(title)) continue;
		// a heading is above any list line; among lists the indent decides, and a plain
		// line is above the bullets right under it
		const weight = m[2] ? m[2].length : 10 + m[1].length * 2 + (m[3] ? 1 : 0);
		while (open.length && open[open.length - 1] >= weight) open.pop();
		out.push({ level: Math.min(open.length, MAX_LEVEL), title: title.slice(0, 200), note: '' });
		open.push(weight);
	}
	return out;
}

/** What a line is. Links are there to open: they are never ticked, nor waited for. */
export type NodeKind = 'STEP' | 'LINK' | 'QUESTION' | 'CHOICE';

export type LinkedItem = {
	id: string;
	type: 'NOTE' | 'TODO' | 'LOOP';
	status: 'OPEN' | 'DONE' | 'DROPPED' | null;
	/** the day it's planned for */
	day?: Date | null;
	closedAt?: Date | null;
};
export type NodeRow = {
	id: string;
	parentId: string | null;
	kind: NodeKind;
	title: string;
	url: string;
	note: string;
	label: string;
	icon: string;
	done: boolean;
	item: LinkedItem | null;
};
export type RoadNode = NodeRow & { children: RoadNode[] };

/**
 * The rows (in order) as a tree, with `done` as it really is. A line that is also a
 * to-do in a project is done when that to-do is; a line with others under it when
 * all of them are; and whatever is under a finished to-do is finished too. Of a
 * choice one is enough, and only what was really picked is ticked. What was dropped
 * in the project isn't on the road, until it's opened again.
 */
export function readRoad(rows: NodeRow[]): RoadNode[] {
	const below = new Map<string | null, NodeRow[]>();
	for (const r of rows) below.set(r.parentId, [...(below.get(r.parentId) ?? []), r]);
	const on = (id: string | null) =>
		(below.get(id) ?? []).filter((r) => r.item?.status !== 'DROPPED');
	const build = (row: NodeRow, above: boolean): RoadNode => {
		const ticked = above || row.item?.status === 'DONE';
		const choice = row.kind === 'CHOICE';
		const children = on(row.id).map((c) => build(c, ticked && !choice));
		const own = ticked || (!row.item && row.done);
		const parts = children.filter(ticks);
		if (choice) return { ...row, children, done: own || parts.some((c) => c.done) };
		return { ...row, children, done: parts.length ? parts.every((c) => c.done) : own };
	};
	return on(null).map((r) => build(r, false));
}

/** Whether a line can be done at all. */
export const ticks = (n: { kind: NodeKind }) => n.kind !== 'LINK';

/** An open question is answered in its project, never ticked off here. */
export const isQuestion = (n: RoadNode) => n.item?.type === 'LOOP' && n.item.status === 'OPEN';

export const everyNode = (nodes: RoadNode[]): RoadNode[] =>
	nodes.flatMap((n) => [n, ...everyNode(n.children)]);

/** What to write when a line is ticked or unticked: the lines and to-dos of its stage. */
export function tick(
	stages: RoadNode[],
	id: string,
	on: boolean
): { nodes: { id: string; done: boolean }[]; items: { id: string; done: boolean }[] } | null {
	const stage = stages.find((s) => everyNode([s]).some((n) => n.id === id));
	if (!stage) return null;
	const nodes: { id: string; done: boolean }[] = [];
	const items: { id: string; done: boolean }[] = [];
	const visit = (n: RoadNode, inside: boolean): boolean => {
		const hit = inside || n.id === id;
		const parts = n.children.filter(ticks);
		let done = hit && !isQuestion(n) ? on : n.done;
		if (n.kind === 'CHOICE' && parts.length) {
			// done as a whole: which one it was stays open
			if (!(hit && on)) {
				const now = parts.map((c) => visit(c, hit));
				if (now.some((v, i) => v !== parts[i].done)) done = now.some(Boolean);
			}
		} else if (parts.length) done = parts.map((c) => visit(c, hit)).every(Boolean);
		nodes.push({ id: n.id, done });
		if (n.item?.type === 'TODO')
			if ((n.item.status === 'DONE') !== done) items.push({ id: n.item.id, done });
		return done;
	};
	visit(stage, false);
	return { nodes, items };
}

/** How far along, in the lines that can be ticked. */
export function countRoad(stages: RoadNode[]): { done: number; total: number } {
	const endsOf = (n: RoadNode): RoadNode[] => {
		const parts = n.kind === 'CHOICE' ? [] : n.children.filter(ticks);
		return parts.length ? parts.flatMap(endsOf) : [n];
	};
	const ends = stages.flatMap(endsOf);
	return { done: ends.filter((n) => n.done).length, total: ends.length };
}

/** The one small thing to do next: the first line still to do, inside the stop you're at. */
export function nextOnRoad(stages: RoadNode[]): { stop: RoadNode; step: RoadNode } | null {
	const stop = stages.find((s) => !s.done);
	if (!stop) return null;
	let step = stop;
	// of a choice one is enough, and which one isn't ours to say
	while (step.kind !== 'CHOICE') {
		const below = step.children.find((c) => ticks(c) && !c.done);
		if (!below) break;
		step = below;
	}
	return { stop, step };
}

/** Is this only the name of a stop? Then the road says it already, and knows when it's done. */
export const namesStop = (stages: RoadNode[], text: string) =>
	stages.some((s) => s.title === text || lineText(s) === text);

/** A line that asks something becomes an open question in a project made of it. */
export const asks = (n: { kind: NodeKind; title: string; children: unknown[] }) =>
	n.kind === 'QUESTION' || (ticks(n) && !n.children.length && n.title.trim().endsWith('?'));

/** A line as the text of a to-do. */
export const lineText = (n: { label: string; title: string; url: string }) =>
	`${n.label && `${n.label}: `}${n.title}${n.url && ` ${n.url}`}`;

/** The same to-do under its line's new name. What else was written in it stays. */
export function reword(
	body: string,
	was: { label: string; title: string; url: string },
	now: { label: string; title: string; url: string }
): string {
	if (body === lineText(was) || !body.includes(was.title)) return lineText(now);
	let text = body.replace(was.title, () => now.title);
	if (was.label !== now.label) {
		if (was.label && text.startsWith(was.label))
			text = text.slice(was.label.length).replace(/^\s*[:—–-]?\s*/, '');
		if (now.label) text = `${now.label}: ${text}`;
	}
	if (was.url !== now.url) {
		if (was.url && text.includes(was.url)) text = text.replace(was.url, () => now.url).trim();
		else if (now.url) text = text.replace(/$/m, () => ` ${now.url}`);
	}
	return text;
}

/** What a stage explains and links to, as one reference note. Empty if nothing. */
export function stageNote(stage: RoadNode): string {
	if (!everyNode([stage]).some((n) => n.note.trim() || n.url)) return '';
	const parts = [`# ${stage.title} +roadmap`];
	if (stage.note.trim()) parts.push(stage.note.trim());
	for (const n of everyNode(stage.children))
		if (n.note.trim() || n.url)
			parts.push([`## ${n.title}`, n.url, n.note.trim()].filter(Boolean).join('\n'));
	return parts.join('\n\n');
}
