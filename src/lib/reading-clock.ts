// How long someone really reads. A page can stay open while nobody is there, so time only counts
// between signs of life; after a while without any it stops and asks.

/** Without a sign for so long, in seconds, it asks. */
export const ASK_AFTER = 5 * 60;
/** Of a silence nobody explained, so much still counts. */
const GRACE = 60;

export class ReadingClock {
	#sure = 0;
	#maybe = 0;
	asking = false;
	constructor(readonly askAfter = ASK_AFTER) {}

	/** Time went by with the page in sight. */
	pass(seconds: number) {
		if (this.asking) return;
		this.#maybe += seconds;
		if (this.#maybe >= this.askAfter) this.asking = true;
	}
	/** They scrolled, clicked or typed. If it had asked by then, they were away. */
	sign() {
		this.#settle(this.asking ? GRACE : Infinity);
	}
	/** "Yes, still reading." */
	yes() {
		this.#settle(Infinity);
	}
	/** The page is closed or out of sight. */
	leave() {
		this.#settle(this.asking ? GRACE : Infinity);
	}
	#settle(most: number) {
		this.#sure += Math.min(this.#maybe, most);
		this.#maybe = 0;
		this.asking = false;
	}
	/** Whole seconds that are sure, to be saved; they start over. */
	take(): number {
		const whole = Math.floor(this.#sure);
		this.#sure -= whole;
		return whole;
	}
	/** Not saved yet, to be shown. */
	get running() {
		return this.#sure + this.#maybe;
	}
}

/**
 * How far someone is, as one thing: "4 of 51 min". Just "51 min" before they began, and
 * "1 h so far" once it took longer or nobody knows how long it is.
 */
export function progress(seconds: number, minutes = 0): string {
	const min = Math.floor(seconds / 60);
	if (seconds < 1) return minutes ? `${minutes} min` : '';
	if (min < minutes) return `${min || '<1'} of ${minutes} min`;
	return `${spent(seconds) || '<1 min'} so far`;
}

/** "12 min", "1 h 5 min"; nothing before the first minute. */
export function spent(seconds: number): string {
	const min = Math.floor(seconds / 60);
	if (min < 1) return '';
	const h = Math.floor(min / 60);
	return [h && `${h} h`, min % 60 && `${min % 60} min`].filter(Boolean).join(' ');
}
