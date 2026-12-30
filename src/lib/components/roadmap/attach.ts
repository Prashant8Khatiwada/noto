// What's pasted on a name on the road, but is no name: a picture or a file, or a text to read.
import { filesOf, uploadAsMarkdown } from '#lib/components/items/upload.js';
import { isReading, MAX_DOC, splitDocument } from '#lib/docs.js';
import { isChat } from '#lib/conversations.js';
import { markdownFromHtml } from '#lib/editor/from-html.js';

type Page = { title: string; note: string };
const add = (to: Page, text: string) => {
	to.note = [to.note.trim(), text].filter(Boolean).join('\n\n').slice(0, MAX_DOC);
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
	return true;
}
