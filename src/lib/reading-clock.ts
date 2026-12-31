// How long someone really reads. A page can stay open while nobody is there, or while they talk to
// somebody, so a silence counts for no longer than what's on the screen takes them to read. After
// a longer one it stops and asks; an answer at once says they were there all along.

/** Who answers within so many seconds was reading; later they had only just come back. */
export const AT_ONCE = 15;

export type Patience = {
	/** of a silence nobody explained, so many seconds count */
	fair: number;
	/** without a sign for so long, it asks */
	ask: number;
	/** a page where nothing can be noticed: a silence that ends by itself counts whole */
	blind?: boolean;
};
const between = (min: number, n: number, max: number) => Math.min(max, Math.max(min, n));
/** By how many seconds what's on the screen takes them; some think, or go over it twice. */
export const patienceFor = (screen: number): Patience => ({
	fair: between(45, screen * 1.5, 180),
	ask: between(120, screen * 2.5, 240)
});
export const BLIND: Patience = { fair: 180, ask: 600, blind: true };

export class ReadingClock {
	#sure = 0;
	#maybe = 0;
	#waited = 0;
	asking = false;
	constructor(public patience: Patience = patienceFor(60)) {}

	/** Time went by with the page in sight. */
	pass(seconds: number) {
		if (this.asking) {
			this.#waited += seconds;
			return;
		}
		this.#maybe += seconds;
		if (this.#maybe >= this.patience.ask) this.asking = true;
	}
	/** They scrolled, clicked or typed, or said "Yes". */
	sign() {
		const there = this.asking ? this.#waited <= AT_ONCE : this.patience.blind;
		this.#settle(there ? Infinity : this.patience.fair);
	}
	/** The page is closed or out of sight, or they do something else beside it. */
	leave() {
		this.#settle(this.patience.blind && !this.asking ? Infinity : this.patience.fair);
	}
	#settle(most: number) {
		this.#sure += Math.min(this.#maybe, most);
		this.#maybe = this.#waited = 0;
		this.asking = false;
	}
	/** Whole seconds that are sure, to be saved; they start over. */
	take(): number {
		const whole = Math.floor(this.#sure);
		this.#sure -= whole;
		return whole;
	}
	/** Not saved yet, to be shown: never more than will stay. */
	get running() {
		return this.#sure + Math.min(this.#maybe, this.patience.fair);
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
