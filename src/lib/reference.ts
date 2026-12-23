// Reference notes: notes worth coming back to, i.e. with a title ("# Title") or
// a +tag. The form shows title, tags and text apart; they are stored together
// as the same Markdown you could type in the writing box.
import { tagsOf } from '#lib/capture/parse.js';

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

/** Notes by tag (a note with two tags is under both), biggest group first; no tag = "other", last. */
export function groupReference<T extends { body: string }>(notes: T[]) {
	const groups = new Map<string, T[]>();
	for (const n of notes) {
		const tags = tagsOf(n.body);
		if (!tags.length && !splitNote(n.body).title) continue; // a passing thought, not reference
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
