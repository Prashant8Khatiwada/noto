// Ask: a chat with the user's own AI, which can be given the notes that fit the
// question. Shared by the browser and the server.
import { z } from 'zod';

export const MAX_QUESTION = 8000;
/** A chat longer than this gets slow and costly; start a new one. */
export const MAX_MESSAGES = 100;

const source = z.object({
	n: z.number(),
	kind: z.enum(['project', 'decision', 'note', 'todo', 'question']),
	title: z.string(),
	href: z.string()
});
/** Something of the user's own that an answer is based on. */
export type Source = z.infer<typeof source>;

export const messageSchema = z.object({
	role: z.enum(['user', 'assistant']),
	text: z.string(),
	sources: z.array(source).optional(),
	/** the user pressed Stop, or it was cut off */
	partial: z.boolean().optional()
});
export type ChatMessage = z.infer<typeof messageSchema>;

/** What the server sends while it answers, one JSON object a line. */
export type ChatEvent =
	| { t: 'start'; id: string }
	| { t: 'text'; v: string }
	| { t: 'done'; message: ChatMessage }
	| { t: 'error'; message: string };

// The model marks what it used as [n3]. An unusual form, so code like a[0] is left alone.
const MARK = /[ \t]?\[n\d+(?:\s*,\s*n\d+)*\]/g;

/** Turns the marks into [1], [2]… in the order they appear, and lists what they stand for. */
export function cite(text: string, given: Source[]): { text: string; sources: Source[] } {
	const byNumber = new Map(given.map((s) => [s.n, s]));
	const used: Source[] = [];
	const out = text.replace(MARK, (mark) => {
		const found = (mark.match(/\d+/g) ?? []).flatMap((d) => byNumber.get(Number(d)) ?? []);
		const numbers = found.map((s) => {
			let i = used.indexOf(s);
			if (i < 0) i = used.push(s) - 1;
			return i + 1;
		});
		return numbers.length ? ` [${[...new Set(numbers)].join(', ')}]` : '';
	});
	return { text: out.trim(), sources: used.map((s, i) => ({ ...s, n: i + 1 })) };
}

/** The answer while it is still coming in: without marks, or the start of one. */
export const withoutMarks = (text: string) =>
	text.replace(MARK, '').replace(/[ \t]?\[(?:n[\d,\sn]*)?$/, '');

/** The whole chat as text, the way Import a chat reads it. */
export const transcript = (messages: ChatMessage[]) =>
	messages.map((m) => `${m.role === 'user' ? 'You' : 'AI'}: ${m.text}`).join('\n\n');
