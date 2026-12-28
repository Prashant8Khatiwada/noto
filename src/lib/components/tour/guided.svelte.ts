// The guided tours' state, so one can be started from anywhere: the search box, /tour in
// the writing box, the guide, or the address /tour.
import { TOURS } from '#lib/tour-steps.js';

export const guided = $state({
	/** the list of tours is open */
	picking: false,
	/** the tour being shown; '' = none */
	tour: '',
	/** its step */
	at: 0,
	/** what the tour is writing in the box on Today */
	typing: '',
	/** tours seen to the end, for the ticks in the list */
	seen: [] as string[]
});

/** Starts a tour, or without a name of one opens the list to pick from. */
export function startTour(id = '') {
	guided.seen = read();
	guided.typing = '';
	guided.at = 0;
	guided.tour = TOURS.some((t) => t.id === id) ? id : '';
	guided.picking = !guided.tour;
}

const SEEN = 'sketchroad:toured';
/** 1 is what was kept when there was only one tour. */
function read(): string[] {
	try {
		return (localStorage.getItem(SEEN) ?? '').split(' ').filter((id) => id && id !== '1');
	} catch {
		return [];
	}
}
export function tourSeen(): boolean {
	try {
		return localStorage.getItem(SEEN) !== null;
	} catch {
		return true; // storage is off: don't start it on every visit
	}
}
export function rememberTour(id = '') {
	if (id && !guided.seen.includes(id)) guided.seen = [...guided.seen, id];
	try {
		localStorage.setItem(SEEN, ['1', ...guided.seen].join(' '));
	} catch {
		// then it's offered on Today, but never starts by itself
	}
}
