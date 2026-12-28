// The guided tour's state, so it can be started from anywhere: the search box, /tour in
// the writing box, the guide, or the address /tour.
export const guided = $state({
	/** the step shown; -1 = not running */
	at: -1,
	/** what the tour is writing in the box on Today */
	typing: ''
});

export function startTour() {
	guided.typing = '';
	guided.at = 0;
}

const SEEN = 'sketchroad:toured';
export function tourSeen(): boolean {
	try {
		return localStorage.getItem(SEEN) !== null;
	} catch {
		return true; // storage is off: don't start it on every visit
	}
}
export function rememberTour() {
	try {
		localStorage.setItem(SEEN, '1');
	} catch {
		// then it's offered on Today, but never starts by itself
	}
}
