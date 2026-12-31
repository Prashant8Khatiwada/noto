// How long someone really reads. A page can stay open while nobody is there, or while they talk to
// somebody, so a silence counts for no longer than what's on the screen takes them to read. After
// a longer one it pauses, and goes on with the next sign of them.

/** Who is back within so many seconds was reading; later they had only just returned. */
export const AT_ONCE = 30;

export type Patience = {
	/** of a silence nobody explained, so many seconds count */
	fair: number;
	/** without a sign for so long, it pauses */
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

/** Time that wasn't counted, of all that went by: they can say how much of it they read. */
export type Missed = { why: 'quiet' | 'away'; all: number; counted: number };
/** Shorter isn't worth a question, and after longer nobody was reading. */
const worthAsking = (m: Missed) => m.all - m.counted >= 120 && m.all <= 60 * 60;

export class ReadingClock {
	#sure = 0;
	#maybe = 0;
	#waited = 0;
	/** nothing moved for too long: it goes on with the next sign */
	paused = false;
	/** stopped by hand: only they go on */
	held = false;
	/** they are somewhere else, for so many seconds; null = here */
	#away: number | null = null;
	missed: Missed | null = null;
	constructor(public patience: Patience = patienceFor(60)) {}

	/** Time went by. */
	pass(seconds: number) {
		if (this.held) return;
		if (this.#away !== null) this.#away += seconds;
		else if (this.paused) this.#waited += seconds;
		else {
			this.#maybe += seconds;
			if (this.#maybe >= this.patience.ask) this.paused = true;
		}
	}
	/** They scrolled, clicked or typed here, or came back. */
	sign() {
		if (this.held) return;
		if (this.#away !== null) {
			const all = this.#away;
			this.#away = null;
			// a look at something else is part of reading
			const counted = all <= AT_ONCE ? all : 0;
			this.#sure += counted;
			this.#miss({ why: 'away', all, counted });
			return;
		}
		const all = this.#maybe + this.#waited;
		const there = this.paused ? this.#waited <= AT_ONCE : this.patience.blind;
		const counted = this.#settle(there ? Infinity : this.patience.fair);
		if (!there) this.#miss({ why: 'quiet', all, counted });
	}
	/** Out of sight, or another window is in front. */
	leave() {
		if (this.held || this.#away !== null) return;
		this.#settle(this.patience.blind && !this.paused ? Infinity : this.patience.fair);
		this.#away = 0;
	}
	get away() {
		return this.#away !== null;
	}
	/** The end. */
	close() {
		if (this.#away === null) this.leave();
	}
	/** Stop, until they go on. */
	hold() {
		this.sign();
		this.missed = null;
		this.held = true;
	}
	goOn() {
		this.held = false;
	}
	/** As new: what was counted so far was only looking around. */
	drop() {
		this.#sure = this.#maybe = this.#waited = 0;
		this.#away = this.missed = null;
		this.paused = this.held = false;
	}
	/** "I read so much of it", from 0 to 1: the seconds that adds. */
	claim(part: number): number {
		const m = this.missed;
		this.missed = null;
		const more = m ? Math.max(0, m.all * part - m.counted) : 0;
		this.#sure += more;
		return more;
	}
	#miss(m: Missed) {
		if (worthAsking(m)) this.missed = m;
	}
	#settle(most: number) {
		const counted = Math.min(this.#maybe, most);
		this.#sure += counted;
		this.#maybe = this.#waited = 0;
		this.paused = false;
		return counted;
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

/** The text against the time, in seconds: "40 sec ahead", "2 min behind", or "on pace". */
export function raceOf(lead: number): string {
	const off = Math.abs(lead);
	if (off < 20) return 'on pace';
	const much = off < 60 ? `${Math.floor(off / 10) * 10} sec` : spent(off);
	return `${much} ${lead > 0 ? 'ahead' : 'behind'}`;
}

/** A clock that runs: "4:05", "1:02:09". */
export function ticking(seconds: number): string {
	const s = Math.floor(seconds);
	const two = (n: number) => String(n).padStart(2, '0');
	const h = Math.floor(s / 3600);
	const m = Math.floor(s / 60) % 60;
	return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** "12 min", "1 h 5 min"; nothing before the first minute. */
export function spent(seconds: number): string {
	const min = Math.floor(seconds / 60);
	if (min < 1) return '';
	const h = Math.floor(min / 60);
	return [h && `${h} h`, min % 60 && `${min % 60} min`].filter(Boolean).join(' ');
}
