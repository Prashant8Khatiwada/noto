import type { Trigger } from '#lib/capture/editor.js';

export type MenuItem = { key: string; label: string; hint?: string; insert: string };

/** What a writing box can do for the page around it (via bind:api). */
export type RichTextApi = {
	focus(): void;
	/** Puts a mark ("[]", "?", "#", "@", "+", "/") at the caret, as if typed. */
	mark(mark: string): void;
	insertFiles(files: File[]): Promise<void>;
};

/** Suggestions for "#proj" and "@da" at the caret; commands ("/") are built in. */
export type Suggest = (trigger: Trigger) => MenuItem[];
