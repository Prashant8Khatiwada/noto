// The journal: a page about a stop, written freely or made of the answers to a few questions.
// What proves that a stop was really walked is decided here too, the same for everyone.
import { z } from 'zod';

export type Ask = { id: string; ask: string; heading: string };
/** What an answer becomes on the page. */
export type Place = 'part' | 'quote' | 'title';
type Slot = { place: Place; asks: Ask[] };

/** In the order they're asked. A question is never given another meaning: pages keep its id. */
export const SLOTS: Slot[] = [
	{
		place: 'part',
		asks: [
			{
				id: 'start-why',
				ask: 'What was this stop about, and why did it matter to you?',
				heading: ''
			},
			{ id: 'start-before', ask: 'Where were you when you started this one?', heading: '' },
			{ id: 'start-expect', ask: 'What did you expect before you began?', heading: '' }
		]
	},
	{
		place: 'part',
		asks: [
			{ id: 'did-what', ask: 'What did you actually do?', heading: 'What I did' },
			{ id: 'did-day', ask: 'Walk me through it. How did it go?', heading: 'How it went' },
			{
				id: 'did-moment',
				ask: 'Which moment do you remember best?',
				heading: 'The moment I remember'
			}
		]
	},
	{
		place: 'part',
		asks: [
			{ id: 'hard-harder', ask: 'What was harder than you thought?', heading: 'The hard part' },
			{
				id: 'hard-stuck',
				ask: 'Where did you get stuck, and what got you going again?',
				heading: 'Where I got stuck'
			},
			{ id: 'hard-surprise', ask: 'What surprised you?', heading: 'What surprised me' }
		]
	},
	{
		place: 'part',
		asks: [
			{
				id: 'know-new',
				ask: 'What do you know now that you didn’t before?',
				heading: 'What I know now'
			},
			{ id: 'know-next', ask: 'What will you do differently next time?', heading: 'Next time' },
			{ id: 'know-proud', ask: 'What are you a little proud of?', heading: 'What I’m proud of' }
		]
	},
	{
		place: 'quote',
		asks: [
			{
				id: 'say-friend',
				ask: 'What would you tell a friend who’s about to start this?',
				heading: ''
			},
			{ id: 'say-self', ask: 'One sentence to yourself, back at the beginning?', heading: '' }
		]
	},
	{
		place: 'title',
		asks: [
			{
				id: 'name-chapter',
				ask: 'If this was a chapter of a book, what would it be called?',
				heading: ''
			},
			{ id: 'name-day', ask: 'Give this part of the road a name.', heading: '' }
		]
	}
];
/** Not a question: a page written as one likes, with headings, lists and pictures in it. */
export const FREE = 'free';
/** The name of a page written freely. */
export const TITLE = 'name-chapter';
const slotOf = (id: string) => SLOTS.findIndex((s) => s.asks.some((a) => a.id === id));
export const askOf = (id: string) =>
	id === FREE ? { id, ask: '', heading: '' } : SLOTS[slotOf(id)]?.asks.find((a) => a.id === id);

/** One question for each place; others for the next stop, so that a road isn't a form. */
export const asksFor = (stop: number): Ask[] =>
	SLOTS.map((s, i) => s.asks[(stop + (i % 2)) % s.asks.length]);
/** Another question for the same place. */
export function otherAsk(id: string): Ask {
	const { asks } = SLOTS[slotOf(id)];
	return asks[(asks.findIndex((a) => a.id === id) + 1) % asks.length];
}

const placeOf = (id: string): Place | undefined =>
	id === FREE ? 'part' : SLOTS[slotOf(id)]?.place;

/** A stop someone just got to. */
export type Reached = {
	id: string;
	stop: string;
	road: string;
	place: number;
	places: number;
	/** with it the whole road is done */
	finished: boolean;
	/** what they wrote about it when they got there before */
	page: string | null;
	/** its quiz, while it isn't answered */
	quiz: { count: number; must: boolean } | null;
};

export const MOST = 5000;
/** Of a page written freely. */
export const MOST_FREE = 50_000;
export const answersSchema = z
	.array(
		z
			.object({
				ask: z.string().refine((id) => !!placeOf(id), 'Unknown question'),
				text: z.string().trim().max(MOST_FREE, 'That is too long for one page')
			})
			.refine((a) => a.ask === FREE || a.text.length <= MOST, 'One of the answers is too long')
	)
	.max(SLOTS.length)
	.transform((all) => all.filter((a) => a.text))
	.refine((all) => new Set(all.map((a) => slotOf(a.ask))).size === all.length, 'Invalid input')
	// a page is one or the other
	.refine(
		(all) => !isFree(all) || all.every((a) => a.ask === FREE || placeOf(a.ask) === 'title'),
		'Invalid input'
	);
export const isFree = (all: { ask: string }[]) => all.some((a) => a.ask === FREE);
export type Answer = z.infer<typeof answersSchema>[number];

export type Article = {
	title: string;
	parts: { ask: string; heading: string; text: string }[];
	quote: string;
};
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();
export function articleOf(answers: Answer[], stop: string): Article {
	const sorted = answers
		.filter((a) => a.text.trim() && askOf(a.ask))
		.toSorted((a, b) => slotOf(a.ask) - slotOf(b.ask));
	const at = (place: Place) => sorted.filter((a) => placeOf(a.ask) === place);
	return {
		title: oneLine(at('title')[0]?.text ?? '') || stop,
		parts: at('part').map((a) => ({
			ask: a.ask,
			heading: askOf(a.ask)!.heading,
			text: a.text.trim()
		})),
		quote: oneLine(at('quote')[0]?.text ?? '')
	};
}

/** The answers as a text to go on with freely. */
export const asText = (a: Article, photo = '') =>
	[
		photo && `![From the way](/files/${photo})`,
		...a.parts.map((p) => (p.heading ? `## ${p.heading}\n${p.text}` : p.text)),
		a.quote && `> ${a.quote}`
	]
		.filter(Boolean)
		.join('\n');
/** The first picture in a text: it stands for the page in the list and when it's shared. */
export const pictureIn = (text: string) =>
	/!\[[^\]\n]*\]\(\/files\/([0-9a-f-]{36})[^)\n]*\)/.exec(text)?.[1] ?? '';

/** The page as text, to put under a picture. */
export const wordsOf = (a: Article) =>
	[
		a.title,
		...a.parts.map((p) => [p.heading, plain(p.text)].filter(Boolean).join('\n')),
		a.quote && `“${plain(a.quote)}”`
	]
		.filter(Boolean)
		.join('\n\n');

/** Without what only formats it or leads somewhere: for a picture. */
export const plain = (s: string) =>
	s
		.replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, '')
		.replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, '$1')
		.replace(/^\s{0,3}(?:#{1,6}|>)\s+/gm, '')
		.replace(/[*`]+/g, '')
		.trim();

/** The paragraphs of a text, without headings, tables, code and pictures. */
function paragraphs(text: string) {
	const out: { quote: boolean; text: string }[] = [];
	let code = false;
	for (const line of text.split('\n')) {
		if (/^\s*```/.test(line)) code = !code;
		else if (!code && !/^\s*(#{1,6}\s|\||---+\s*$)/.test(line)) {
			const said = plain(line.replace(/^\s*(?:[-*]|\d+\.)\s+(?:\[[ x]?\]\s+)?/i, ''));
			if (said) out.push({ quote: /^\s*>/.test(line), text: said });
		}
	}
	return out;
}
/** Enough to choose from for a picture. */
const CHOICES = 8;
function freeSayings(text: string) {
	const all = paragraphs(text);
	const quote = all.find((p) => p.quote);
	return [
		...(quote ? [{ id: 'quote', label: 'My quote', text: quote.text }] : []),
		...all
			.filter((p) => !p.quote)
			.slice(0, CHOICES)
			.map((p, i) => ({
				id: `free-${i}`,
				label: p.text.length > 26 ? `${p.text.slice(0, 24).trim()}…` : p.text,
				text: p.text
			}))
	];
}

/** What of a page can stand on a picture by itself, the best first. */
export function sayings(a: Article): { id: string; label: string; text: string }[] {
	return [
		...(a.quote ? [{ id: 'quote', label: 'My advice', text: a.quote }] : []),
		...a.parts.flatMap((p) =>
			p.ask === FREE
				? freeSayings(p.text)
				: [{ id: p.ask, label: p.heading || 'How it began', text: p.text }]
		),
		{ id: 'title', label: 'Only the title', text: a.title }
	].map((s) => ({ ...s, text: shorten(plain(oneLine(s.text))) }));
}
/** So much can still be read on a picture. */
const ON_PICTURE = 420;
function shorten(s: string) {
	if (s.length <= ON_PICTURE) return s;
	const cut = s.slice(0, ON_PICTURE);
	// whole sentences, if that leaves enough
	const end = Math.max(...['. ', '! ', '? ', '। '].map((p) => cut.lastIndexOf(p)));
	return end > ON_PICTURE / 2 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}…`;
}

/** The handwriting on pictures knows these letters; words in others are left out of them. */
export const canDraw = (s: string) => !/[^\p{Script=Latin}\p{Script=Devanagari}\P{L}]/u.test(s);

// ---- points

export const POINTS = 10;
const words = new Intl.Segmenter(undefined, { granularity: 'word' });
/**
 * Two answers that say something, a few sentences written freely, or a photo with a few words. It only has to be more work to
 * fake than to do: nobody judges what is written. Counted in different words, in any language.
 */
export function proven(answers: Answer[], photo: boolean): boolean {
	const said = new Set(
		answers.flatMap((a) =>
			[...words.segment(plain(a.text).toLowerCase())].flatMap((w) =>
				w.isWordLike ? [w.segment] : []
			)
		)
	);
	return photo ? said.size >= 5 : said.size >= 15 && (answers.length >= 2 || isFree(answers));
}

// ---- the picture

export const SHAPES = {
	square: { label: 'Square', for: 'Instagram, Facebook', w: 1080, h: 1080 },
	tall: { label: 'Tall', for: 'Instagram, LinkedIn', w: 1080, h: 1350 },
	story: { label: 'Story', for: 'Stories, TikTok, WhatsApp', w: 1080, h: 1920 },
	wide: { label: 'Wide', for: 'X, LinkedIn', w: 1200, h: 675 }
} as const;
export type Shape = keyof typeof SHAPES;
export const LOOKS = { paper: 'Paper', night: 'Night', sun: 'Sun' } as const;
export type Look = keyof typeof LOOKS;
