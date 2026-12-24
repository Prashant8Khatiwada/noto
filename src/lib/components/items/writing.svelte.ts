// One note being written. Saves by itself a moment after you stop, one save at a
// time and in order, so nothing typed during a save is lost.
import { invalidateAll } from '$app/navigation';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import type { StickyColor } from '#lib/sticky.js';
import { sendItem } from './post.js';

const PAUSE = 600;

/** What's on the paper but not in the page's data yet, by note. */
export const written = new SvelteMap<string, { text: string; color: StickyColor }>();
/** Saved while still on the blank sheet: not shown a second time on the board. */
export const onBlank = new SvelteSet<string>();
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not shown anywhere
const live = new Set<Writing>();

export class Writing {
	id: string;
	text: string;
	color: StickyColor;
	state = $state<'' | 'saving' | 'saved' | 'failed'>('');
	#sent: string;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#queue: Promise<void> = Promise.resolve();
	#blank: boolean;

	constructor(id: string, text: string, color: StickyColor) {
		this.id = id;
		this.text = text;
		this.color = color;
		this.#blank = !id;
		this.#sent = this.#now;
		live.add(this);
	}
	get #now() {
		return `${this.color}\n${this.text.trim()}`;
	}
	get #waiting() {
		return !!this.text.trim() && this.#now !== this.#sent;
	}

	change(text: string, color = this.color) {
		this.text = text;
		this.color = color;
		if (this.id && text.trim()) written.set(this.id, { text, color });
		clearTimeout(this.#timer);
		if (this.#waiting) this.#timer = setTimeout(() => void this.flush(), PAUSE);
	}

	/** Saves what isn't saved yet. */
	flush(): Promise<void> {
		clearTimeout(this.#timer);
		this.#queue = this.#queue.then(async () => {
			if (!this.#waiting) return;
			const now = this.#now;
			const { text, color } = this;
			this.state = 'saving';
			const saved = await sendItem('sticky', { id: this.id, text, color });
			if (!saved) {
				this.state = 'failed';
				return;
			}
			this.#sent = now;
			if (!this.id && typeof saved.id === 'string') {
				this.id = saved.id;
				if (this.#blank) onBlank.add(this.id);
			}
			written.set(this.id, { text, color });
			this.state = this.#waiting ? 'saving' : 'saved';
		});
		return this.#queue;
	}

	/** Pen down: saves the rest and brings the page up to date. False if it couldn't be saved. */
	async finish(): Promise<boolean> {
		await this.flush();
		if (this.#waiting) return false;
		live.delete(this);
		if (this.state) await invalidateAll();
		onBlank.delete(this.id);
		// unless someone is writing on it again already
		if (![...live].some((w) => w.id === this.id)) written.delete(this.id);
		return true;
	}

	/** The tab is closing: one last try that outlives the page. */
	lastCall() {
		if (this.#waiting)
			void sendItem('sticky', { id: this.id, text: this.text, color: this.color }, true);
	}
}

/** Whether a mouse button or finger is down right now. */
export const pressed = { down: false };

if (typeof window !== 'undefined') {
	window.addEventListener('pagehide', () => {
		for (const w of live) w.lastCall();
	});
	window.addEventListener('pointerdown', () => (pressed.down = true), true);
	for (const type of ['pointerup', 'pointercancel'])
		window.addEventListener(type, () => (pressed.down = false), true);
}
