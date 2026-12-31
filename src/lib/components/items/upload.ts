import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';

/** Uploads a file and returns the Markdown to put in the text, or null (with a toast). */
export async function uploadAsMarkdown(file: File): Promise<string | null> {
	const body = new FormData();
	body.set('file', file);
	try {
		const res = await fetch(resolve('/(app)/files'), { method: 'POST', body });
		const data = (await res.json().catch(() => ({}))) as {
			url?: string;
			name?: string;
			mime?: string;
			message?: string;
		};
		if (!res.ok || !data.url) {
			toast.error(data.message ?? 'Could not upload that file.');
			return null;
		}
		const label = (data.name ?? 'file').replace(/[[\]]/g, '');
		return data.mime?.startsWith('image/') ? `![${label}](${data.url})` : `[${label}](${data.url})`;
	} catch {
		toast.error('Could not upload that file.');
		return null;
	}
}

export type Copied = { alt: string; src: string; url: string; w?: number; h?: number };

/** ![alt](address "title"), or the link that the writing box makes of it */
export const FAR = /!?\[([^\]\n]*)\]\((https?:\/\/[^\s()<>"]+)(?:\s+"([^"\n]*)")?\)/gi;

/** The size a picture had on its page: what that asked for (askedSize), and its own size. */
export function shownSize(asked: string, nw: number, nh: number) {
	const known = /^\d*,\d*,\d*,\d*,(cover|contain)?$/.test(asked) ? asked.split(',') : [];
	const [w, h, maxW, maxH] = [0, 1, 2, 3].map((i) => Number(known[i]) || undefined);
	const wide = maxW ?? Infinity;
	const high = maxH ?? Infinity;
	let box: [number, number];
	if (!w && !h) {
		const by = Math.min(1, wide / nw, high / nh);
		box = [nw * by, nh * by];
	} else {
		const width = Math.min(w ?? (Math.min(h!, high) * nw) / nh, wide);
		box = [width, Math.min(h ?? (width * nh) / nw, high)];
	}
	if (known[4] === 'contain') {
		const by = Math.min(box[0] / nw, box[1] / nh);
		box = [nw * by, nh * by];
	}
	return { w: Math.max(1, Math.round(box[0])), h: Math.max(1, Math.round(box[1])) };
}
async function sizeOf(url: string, asked: string) {
	const img = new Image();
	img.src = resolve('/') + url.slice(1);
	try {
		await img.decode();
		return shownSize(asked, img.naturalWidth, img.naturalHeight);
	} catch {
		return {}; // no picture after all: shown like one without a size
	}
}

/**
 * Pictures of other sites in a text that was pasted: each is copied into our own files, so it
 * shows, and stays when their site goes. `put` gets its new address; false: no need for more.
 */
export async function copyPictures(
	md: string,
	put: (picture: Copied) => boolean,
	progress: (done: number, all: number) => void = () => {}
) {
	const text = md.replace(/^\s*(`{3,}|~{3,})[^]*?^\s*\1/gm, ''); // an example in code is no picture
	const found = [...text.matchAll(FAR)].filter((m) => m[0].startsWith('!'));
	const all = [...new Map(found.map((m) => [m[2], { alt: m[1], asked: m[3] ?? '' }]))];
	if (!all.length) return;
	const left = [...all];
	let done = 0;
	let failed = 0;
	let why = '';
	progress(0, all.length);
	const work = async () => {
		for (let next = left.shift(); next; next = left.shift()) {
			const [src, { alt, asked }] = next;
			const res = await fetch(resolve('/(app)/files/copy'), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ url: src })
			}).catch(() => null);
			const data = (await res?.json().catch(() => null)) as {
				url?: string;
				message?: string;
			} | null;
			if (!res?.ok || !data?.url) {
				failed++;
				why = data?.message ?? why;
				// too many, or no space: the others wouldn't get in either
				if (res?.status === 429 || res?.status === 413) failed += left.splice(0).length;
			} else if (!put({ alt, src, url: data.url, ...(await sizeOf(data.url, asked)) }))
				left.length = 0;
			progress(++done, all.length);
		}
	};
	await Promise.all([work(), work(), work(), work()]);
	if (failed)
		toast.warning(
			`${failed === 1 ? 'One picture' : `${failed} pictures`} could not be copied and stayed a link. ${why}`.trim()
		);
}

/** Files from a paste or drop event, if any. */
export const filesOf = (e: ClipboardEvent | DragEvent) => [
	...(('clipboardData' in e ? e.clipboardData : e.dataTransfer)?.files ?? [])
];
