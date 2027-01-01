// The pace of whoever sits here: from the server with every page, newer once they read some more.
import { page } from '$app/state';
import { resolve } from '$app/paths';
import { minutesFor, readingWords } from '#lib/docs.js';
import { paceOf, type Pace } from '#lib/pace.js';

let newer = $state.raw<{ user: string; pace: Pace } | null>(null);

/** begun since the page was loaded */
const begun = $state<Record<string, number>>({});

const userId = () => (page.data.user as { id: string } | null | undefined)?.id;

export function paceNow(): Pace {
	if (newer && newer.user === userId()) return newer.pace;
	return (page.data.pace as Pace | undefined) ?? paceOf();
}
const key = (doc: string) => `${userId()} ${doc}`;
/** Words a minute for this text: one that was begun keeps what it was begun with. */
export function wpmFor(doc?: string): number {
	const kept =
		doc && ((page.data.begun as Record<string, number> | undefined)?.[doc] ?? begun[key(doc)]);
	return kept || paceNow().wpm;
}
/** From now on its length stays as it's told. */
export function beginText(doc: string) {
	begun[key(doc)] ??= wpmFor(doc);
}
/** How long a text takes them, in minutes. */
export const minutesToRead = (text: string, doc?: string) =>
	minutesFor(readingWords(text), wpmFor(doc));
/** A text was finished: the next ones follow it. */
export function setPace(pace: Pace) {
	const user = userId();
	if (user) newer = { user, pace };
}

export async function forgetPace() {
	const res = await fetch(resolve('/(app)/reading/pace'), { method: 'DELETE' });
	if (!res.ok || res.redirected) throw new Error('Not saved');
	setPace((await res.json()) as Pace);
}
