import type { AboutVideo } from '#lib/video.js';
import { videoOf } from '#lib/video.js';

// A video's title and picture, from the site it's on. Only the sites in #lib/video.ts are
// asked, each at its own fixed address, so a link can't send us anywhere else.

const known = new Map<string, { about: AboutVideo | null; until: number }>();
const HOURS = 3_600_000;

const isWeb = (v: unknown): v is string =>
	typeof v === 'string' && v.length <= 2000 && v.startsWith('https://') && URL.canParse(v);

export async function aboutVideo(link: string): Promise<AboutVideo | null> {
	const at = videoOf(link)?.about;
	if (!at) return null;
	const had = known.get(at);
	if (had && had.until > Date.now()) return had.about;
	let about: AboutVideo | null = null;
	let keep = 12 * HOURS;
	try {
		const res = await fetch(at, { signal: AbortSignal.timeout(8000), redirect: 'error' });
		// a private one, or none: that's an answer too
		if (res.ok) {
			const said = (await res.json()) as Record<string, unknown>;
			about = {
				title: typeof said.title === 'string' ? said.title.trim().slice(0, 300) : '',
				picture: isWeb(said.thumbnail_url) ? said.thumbnail_url : '',
				seconds: Number(said.duration) > 0 ? Number(said.duration) : 0
			};
		} else if (res.status === 429 || res.status >= 500) keep = HOURS / 60;
	} catch {
		keep = HOURS / 60; // not reached just now
	}
	if (known.size >= 1000) known.delete(known.keys().next().value!);
	known.set(at, { about, until: Date.now() + keep });
	return about;
}
