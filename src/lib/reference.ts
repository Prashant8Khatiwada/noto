// Reference notes: notes worth coming back to, i.e. with a title ("# Title") or
// a +tag. The form shows title, tags and text apart; they are stored together
// as the same Markdown you could type in the writing box.
import { tagsOf } from '#lib/capture/parse.js';
import { everyNode, type RoadNode } from '#lib/outline.js';

export type NoteParts = { title: string; tags: string[]; text: string };

const HEADING = /^#{1,3}\s+(.*)$/;
const LAST_TAG = /(?:^|\s+)\+([a-z][a-z0-9-]{0,39})$/i;

export function splitNote(body: string): NoteParts {
	const [first, ...rest] = body.split('\n');
	const heading = HEADING.exec(first.trim());
	if (!heading) return { title: '', tags: [], text: body };
	let title = heading[1].trim();
	const tags: string[] = [];
	for (let m = LAST_TAG.exec(title); m; m = LAST_TAG.exec(title)) {
		tags.unshift(m[1].toLowerCase());
		title = title.slice(0, m.index).trim();
	}
	return { title, tags, text: rest.join('\n').trim() };
}

export function joinNote({ title, tags, text }: NoteParts): string {
	const plus = tags.map((t) => `+${t}`).join(' ');
	const heading = title.trim() ? `# ${[title.trim(), plus].filter(Boolean).join(' ')}` : '';
	return [heading, text.trim(), heading ? '' : plus].filter(Boolean).join('\n');
}

/** "Resources, +ai tools" → ["resources", "ai", "tools"]; null if a word can't be a tag. */
export function readTags(input: string): string[] | null {
	const words = input
		.toLowerCase()
		.split(/[\s,]+/)
		.map((w) => w.replace(/^[+#]/, ''))
		.filter(Boolean);
	return words.every((w) => /^[a-z][a-z0-9-]{0,39}$/.test(w)) ? [...new Set(words)] : null;
}

/** What a list shows for a note: its title, or its first line. */
export function noteLabel(body: string): string {
	const { title, text } = splitNote(body);
	return (
		title ||
		text
			.split('\n')
			.find((l) => l.trim())
			?.trim() ||
		'Untitled'
	);
}

/** Whether a note is reference (a title or a tag), not a passing thought. */
export const isReference = (body: string) => tagsOf(body).length > 0 || !!splitNote(body).title;

/** What a project's new notes start with: the text of its note tagged +template, if it has one. */
export function startOf(notes: { body: string }[]) {
	const template = notes.find((n) => tagsOf(n.body).includes('template'));
	return template && { title: '', text: splitNote(template.body).text };
}

/** The first line under a note's title, without its Markdown, for lists. */
export function notePreview(body: string): string {
	const { title, text } = splitNote(body);
	const lines = text.split('\n').filter((l) => l.trim() && !l.startsWith('```'));
	return (title ? lines : lines.slice(1))
		.slice(0, 4)
		.map((l) =>
			l
				.replace(/^\s*(?:(?:[-*>]|\d+\.|#{1,3})\s+)?(?:\[[ x]?\]\s+)?/i, '')
				.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
				.replace(/[*_`]/g, '')
				.trim()
		)
		.filter(Boolean)
		.join(' · ');
}

export type LinkRow = { label: string; href: string; host: string };
const LINK_LINE = /^\s*[-*]\s+(?:\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/\S+))\s*$/;

/** Splits a note's text into runs of links (a list of nothing but links) and the rest. */
export function linkRuns(text: string): ({ links: LinkRow[] } | { text: string })[] {
	if (text.includes('```')) return [{ text }];
	const out: ({ links: LinkRow[] } | { text: string })[] = [];
	for (const line of text.split('\n')) {
		const m = LINK_LINE.exec(line);
		const href = m?.[2] ?? m?.[3];
		const last = out.at(-1);
		if (m && href && URL.canParse(href)) {
			const host = new URL(href).hostname.replace(/^www\./, '');
			const row = { label: m[1] ?? href.replace(/^https?:\/\/(www\.)?/, ''), href, host };
			if (last && 'links' in last) last.links.push(row);
			else out.push({ links: [row] });
		} else if (last && 'text' in last) last.text += `\n${line}`;
		else out.push({ text: line });
	}
	return out.filter((r) => 'links' in r || r.text.trim());
}

/** Notes by tag (a note with two tags is under both), biggest group first; no tag = "other", last. */
export function groupReference<T extends { body: string }>(notes: T[]) {
	const groups = new Map<string, T[]>();
	for (const n of notes) {
		if (!isReference(n.body)) continue;
		const tags = tagsOf(n.body);
		for (const t of tags.length ? tags : ['']) groups.set(t, [...(groups.get(t) ?? []), n]);
	}
	return [...groups]
		.map(([tag, list]) => ({ tag, notes: list }))
		.sort(
			(a, b) =>
				Number(!a.tag) - Number(!b.tag) ||
				b.notes.length - a.notes.length ||
				a.tag.localeCompare(b.tag)
		);
}

const IN_TEXT =
	/!\[[^\]\n]*\]\([^)\n]*\)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)\]]*[^\s<>)\].,;:!?'"])/g;

export type StopResources = { id: string; name: string; page: boolean; links: LinkRow[] };

/**
 * What a roadmap has to look up, stop by stop: the links on it, those written on its pages,
 * and whether the stop has a page. An address is listed once, where it comes first.
 */
export function roadResources(stages: RoadNode[]): StopResources[] {
	const seen = new Set<string>();
	return stages
		.map((stop) => {
			const links: LinkRow[] = [];
			const add = (href: string, label?: string) => {
				if (seen.has(href) || !URL.canParse(href)) return;
				seen.add(href);
				const host = new URL(href).hostname.replace(/^www\./, '');
				links.push({ label: label || href.replace(/^https?:\/\/(www\.)?/, ''), href, host });
			};
			for (const n of everyNode([stop])) {
				if (n.url) add(n.url, n.title);
				for (const [, label, href, bare] of n.note.matchAll(IN_TEXT))
					if (href || bare) add(href ?? bare, label);
			}
			const name = stop.label ? `${stop.label}: ${stop.title}` : stop.title;
			return { id: stop.id, name, page: !!stop.note.trim(), links };
		})
		.filter((s) => s.page || s.links.length);
}
export const countResources = (stops: StopResources[]) =>
	stops.reduce((n, s) => n + s.links.length + Number(s.page), 0);
