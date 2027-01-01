// Which links are videos we can play here: the sites that have a player for other pages, and
// plain video files. Any other site opens in the reader as a page, or on its own.

export type Video = {
	/** whose it is: YouTube, or for a file the site it's on */
	site: string;
	/** the player's address, or the file's */
	src: string;
	/** a file, played by the browser itself */
	file?: boolean;
	/** where its site tells its title and picture (oEmbed) */
	about?: string;
};

type Site = {
	name: string;
	hosts: string[];
	/** its id in an address, and the player for that */
	find: (url: URL) => { src: string; page: string } | null;
	about: string;
};

/** 90, 90s or 1h2m3s, in seconds */
function secondsIn(v: string | null): number {
	const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(v ?? '');
	return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}
const after = (url: URL, path: RegExp) => path.exec(url.pathname)?.[1];
const withParams = (src: string, params: Record<string, string | number | undefined>) => {
	const url = new URL(src);
	for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, String(v));
	return url.href;
};

const SITES: Site[] = [
	{
		name: 'YouTube',
		hosts: ['youtube.com', 'youtu.be', 'youtube-nocookie.com'],
		about: 'https://www.youtube.com/oembed?format=json',
		find(url) {
			const q = url.searchParams;
			const id =
				(url.hostname.endsWith('youtu.be')
					? after(url, /^\/([\w-]+)\/?$/)
					: url.pathname === '/watch'
						? q.get('v')
						: after(url, /^\/(?:shorts|live|embed|v)\/([\w-]+)\/?$/)) ?? '';
			const list = /^[\w-]{10,64}$/.exec(q.get('list') ?? '')?.[0];
			const player = 'https://www.youtube-nocookie.com/embed/';
			if (/^[\w-]{11}$/.test(id))
				return {
					src: withParams(player + id, {
						autoplay: 1,
						rel: '0',
						start: secondsIn(q.get('t') ?? q.get('start')),
						list
					}),
					page: `https://www.youtube.com/watch?v=${id}`
				};
			if (!list || !/^\/(?:playlist|embed\/videoseries)$/.test(url.pathname)) return null;
			return {
				src: withParams(`${player}videoseries`, { list, autoplay: 1, rel: '0' }),
				page: `https://www.youtube.com/playlist?list=${list}`
			};
		}
	},
	{
		name: 'Vimeo',
		hosts: ['vimeo.com', 'player.vimeo.com'],
		about: 'https://vimeo.com/api/oembed.json',
		find(url) {
			// an unlisted one has a second part: /123/abc
			const m =
				/^\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d{5,12})(?:\/([0-9a-f]{6,20}))?\/?$/.exec(
					url.pathname
				);
			if (!m) return null;
			const h = m[2] ?? /^[0-9a-f]{6,20}$/.exec(url.searchParams.get('h') ?? '')?.[0];
			const at = secondsIn(/^#t=(\w+)$/.exec(url.hash)?.[1] ?? null);
			return {
				src:
					withParams(`https://player.vimeo.com/video/${m[1]}`, { h, autoplay: 1, dnt: 1 }) +
					(at ? `#t=${at}s` : ''),
				page: `https://vimeo.com/${m[1]}${h ? `/${h}` : ''}`
			};
		}
	},
	{
		name: 'Loom',
		hosts: ['loom.com'],
		about: 'https://www.loom.com/v1/oembed',
		find(url) {
			const id = after(url, /^\/(?:share|embed)\/(?:[\w-]*-)?([0-9a-f]{32})\/?$/);
			if (!id) return null;
			return {
				src: withParams(`https://www.loom.com/embed/${id}`, {
					autoplay: 1,
					t: secondsIn(url.searchParams.get('t'))
				}),
				page: `https://www.loom.com/share/${id}`
			};
		}
	},
	{
		name: 'TED',
		hosts: ['ted.com', 'embed.ted.com'],
		about: 'https://www.ted.com/services/v1/oembed.json',
		find(url) {
			const id = after(url, /^\/talks\/(\w{5,200})\/?$/);
			if (!id) return null;
			return { src: `https://embed.ted.com/talks/${id}`, page: `https://www.ted.com/talks/${id}` };
		}
	},
	{
		name: 'Streamable',
		hosts: ['streamable.com'],
		about: 'https://api.streamable.com/oembed.json',
		find(url) {
			const id = after(url, /^\/(?:[eo]\/)?([a-z0-9]{3,10})\/?$/);
			// its own pages look like one too
			if (!id || /^(?:login|signup|pricing|about|terms|privacy|help|documents?)$/.test(id))
				return null;
			return {
				src: `https://streamable.com/e/${id}?autoplay=1`,
				page: `https://streamable.com/${id}`
			};
		}
	}
];

export function videoOf(raw: string): Video | null {
	if (!/^https?:\/\//i.test(raw) || !URL.canParse(raw)) return null;
	const url = new URL(raw);
	const host = url.hostname.replace(/^(?:www|m|music)\./, '');
	const site = SITES.find((s) => s.hosts.includes(host));
	const found = site?.find(url);
	if (site && found)
		return { site: site.name, src: found.src, about: withParams(site.about, { url: found.page }) };
	if (/\.(?:mp4|m4v|webm|ogv|mov)$/i.test(url.pathname))
		return { site: host, src: url.href, file: true };
	return null;
}

/** What its site says about it. */
export type AboutVideo = { title: string; picture: string; seconds: number };

/** 62 -> 1:02, 3723 -> 1:02:03 */
export function runsFor(seconds: number): string {
	const two = (n: number) => String(n).padStart(2, '0');
	const s = Math.round(seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
