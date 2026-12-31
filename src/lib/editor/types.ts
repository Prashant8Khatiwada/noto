import type { Trigger } from '#lib/capture/editor.js';

export type MenuItem = { key: string; label: string; hint?: string; insert: string };

export const FORMATS = [
	'h1',
	'h2',
	'bold',
	'italic',
	'ul',
	'ol',
	'todo',
	'quote',
	'code',
	'table',
	'hr'
] as const;
export type Format = (typeof FORMATS)[number];

/** What a writing box can do for the page around it (via bind:api). */
export type RichTextApi = {
	focus(): void;
	/** Puts a mark ("[]", "?", "#", "@", "+", "/") at the caret, as if typed. */
	mark(mark: string): void;
	insertFiles(files: File[]): Promise<void>;
	/** Formats what's selected, or the line one is on; again takes it off. */
	format(what: Format): void;
	/** What the caret is in. */
	readonly active: readonly Format[];
};

/** Suggestions for "#proj" and "@da" at the caret; commands ("/") are built in. */
export type Suggest = (trigger: Trigger) => MenuItem[];
