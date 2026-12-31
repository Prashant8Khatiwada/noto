// The pace of whoever sits here: from the server with every page, newer once they read some more.
import { page } from '$app/state';
import { resolve } from '$app/paths';
import { countWords, minutesFor } from '#lib/docs.js';
import { paceOf, type Pace, type Read } from '#lib/pace.js';

let newer = $state.raw<{ user: string; pace: Pace } | null>(null);

const userId = () => (page.data.user as { id: string } | null | undefined)?.id;

export function paceNow(): Pace {
	if (newer && newer.user === userId()) return newer.pace;
	return (page.data.pace as Pace | undefined) ?? paceOf();
}
/** How long a text takes them, in minutes. */
export const minutesToRead = (text: string) => minutesFor(countWords(text), paceNow().wpm);

async function send(method: 'POST' | 'DELETE', read?: Read) {
	const user = userId();
	const res = await fetch(resolve('/(app)/reading/pace'), {
		method,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(read ?? {})
	});
	if (!res.ok || res.redirected || !user) throw new Error('Not saved');
	newer = { user, pace: (await res.json()) as Pace };
}
/** A piece was read. One that isn't saved is no loss. */
export const learnPace = (read: Read) => void send('POST', read).catch(() => {});
export const forgetPace = () => send('DELETE');
