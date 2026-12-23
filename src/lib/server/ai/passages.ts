// Which of the user's own lines go along with a question. No embeddings: words
// that match, rare ones counting more, then the newest. Good enough for one
// person's notes, works with every provider, and sends no more than it must.
import type { Source } from '#lib/chat.js';

export type Passage = {
	source: Omit<Source, 'n'>;
	/** what it is, e.g. `Decision, project "Flat"` */
	label: string;
	text: string;
	at: Date;
	open: boolean;
};

const MAX_CHARS = 30_000;
const MAX_ONE = 1500;
const RECENT = 25;

const STOP = new Set(
	'the and for are was were you your with that this what when where which who why how did does have has had can could should would will about from into not but any all some there their then than them they its our out just like want need tell show give make know think use'.split(
		' '
	)
);
/** Plural and simple endings are cut, so "decisions" finds "decision". */
const stem = (w: string) => (w.length > 4 ? w.replace(/(?:ies|(?<!s)s)$/, '') : w);
export const wordsOf = (text: string) => [
	...new Set(
		(text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).filter((w) => !STOP.has(w)).map(stem)
	)
];

// asking for a kind of thing brings that kind up
const KINDS: [RegExp, (p: Passage) => boolean][] = [
	[/\bdeci(?:de|ded|sions?)\b|\bchose\b/i, (p) => p.source.kind === 'decision'],
	[
		/\bquestions?\b|\bundecided\b|\bunanswered\b|\bopen\b/i,
		(p) => p.source.kind === 'question' && p.open
	],
	[/\bto-?dos?\b|\btasks?\b|\bleft\b|\bnext\b/i, (p) => p.source.kind === 'todo' && p.open],
	[/\bprojects?\b/i, (p) => p.source.kind === 'project']
];

/** The passages to send with a question, best first, within the size limit. */
export function choosePassages(all: Passage[], question: string): Passage[] {
	const words = wordsOf(question);
	const haystack = all.map((p) => `${p.label} ${p.text}`.toLowerCase());
	const weight = new Map(
		words.map((w) => {
			const n = haystack.filter((h) => h.includes(w)).length;
			return [w, n ? Math.log(1 + all.length / n) : 0];
		})
	);
	const kinds = KINDS.filter(([ask]) => ask.test(question)).map(([, is]) => is);
	const newest = (a: { p: Passage }, b: { p: Passage }) => b.p.at.getTime() - a.p.at.getTime();
	const scored = all.map((p, i) => ({
		p,
		score:
			words.reduce((sum, w) => sum + (haystack[i].includes(w) ? weight.get(w)! : 0), 0) +
			(kinds.some((is) => is(p)) ? 1.5 : 0)
	}));
	const hits = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || newest(a, b));
	// "what did I do this week" matches no words: the newest lines go along as well
	const rest = scored
		.filter((s) => s.score === 0)
		.sort(newest)
		.slice(0, RECENT);

	const out: Passage[] = [];
	let size = 0;
	for (const { p } of [...hits, ...rest]) {
		const text = p.text.length > MAX_ONE ? `${p.text.slice(0, MAX_ONE)}…` : p.text;
		if (size + text.length > MAX_CHARS) break;
		size += text.length + p.label.length;
		out.push({ ...p, text });
	}
	return out;
}

/** The passages as the model reads them, and the numbers it can refer to. */
export function numbered(passages: Passage[]): { text: string; sources: Source[] } {
	return {
		text: passages.map((p, i) => `[n${i + 1}] ${p.label}:\n${p.text}`).join('\n\n'),
		sources: passages.map((p, i) => ({ ...p.source, n: i + 1 }))
	};
}
