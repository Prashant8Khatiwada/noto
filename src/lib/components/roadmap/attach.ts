// What's pasted on a name on the road, but is no name: a picture or a file, or a text to read.
import { toast } from 'svelte-sonner';
import {
	copyPictures,
	FAR,
	filesOf,
	type Copied,
	uploadAsMarkdown
} from '#lib/components/items/upload.js';
import { isReading, MAX_DOC, splitDocument } from '#lib/docs.js';
import { writePicture } from '#lib/markdown.js';
import { isChat } from '#lib/conversations.js';
import { markdownFromHtml } from '#lib/editor/from-html.js';

type Page = { title: string; note: string };
const add = (to: Page, text: string) => {
	const all = [to.note.trim(), text].filter(Boolean).join('\n\n');
	if (all.length > MAX_DOC) toast.warning('That is very long: only the beginning was kept.');
	to.note = all.slice(0, MAX_DOC);
};

/** Puts files on the page of a stop or step. */
export async function attach(to: Page, files: File[]) {
	for (const file of files) {
		const md = await uploadAsMarkdown(file);
		if (md) add(to, md);
	}
}

/** True when what was pasted belongs on the page of this stop or step, and is there now. */
export function pasteOnPage(e: ClipboardEvent, to: Page): boolean {
	const files = filesOf(e);
	const text = e.clipboardData?.getData('text/plain') ?? '';
	if (files.length && !text.trim()) {
		e.preventDefault();
		void attach(to, files);
		return true;
	}
	if (!text.trim().includes('\n')) return false;
	const page = markdownFromHtml(e.clipboardData?.getData('text/html') ?? '', text) ?? text;
	if (!isReading(page) && !isChat(text)) return false;
	e.preventDefault();
	const doc = splitDocument(page);
	const named = !!to.title.trim();
	if (!named) to.title = doc.title;
	add(to, named ? page.trim() : doc.text);
	void showPictures(to);
	return true;
}

/** The text is there at once; its pictures come after. */
async function showPictures(to: Page) {
	let id: string | number | undefined;
	const here = new Map<string, Copied>();
	await copyPictures(
		to.note,
		(picture) => !!here.set(picture.src, picture),
		(done, all) => {
			id = toast.loading(`Adding pictures: ${done} of ${all}`, { id });
		}
	);
	// all at once: a writing box that shows this text starts over with each change
	// it may have read it by now: there a picture of another site is a link
	to.note = to.note.replace(FAR, (all: string, alt: string, src: string) => {
		const got = here.get(src);
		return got?.alt === alt ? writePicture({ ...got, src: got.url }) : all;
	});
	if (id !== undefined) toast.dismiss(id);
}
