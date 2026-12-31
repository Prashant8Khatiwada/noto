// How the reader looks for whoever sits here: kept in this browser.
import { lookSchema, USUAL, type Look } from '#lib/reading.js';

const KEY = 'sketchroad:reading';

export const look: Look = $state({ ...USUAL });

/** Once the page is awake: the server doesn't know it. */
export function loadLook() {
	try {
		Object.assign(look, lookSchema.parse(JSON.parse(localStorage.getItem(KEY) ?? '{}')));
	} catch {
		// nothing kept, or no storage here
	}
}

export function setLook(change: Partial<Look>) {
	Object.assign(look, change);
	try {
		localStorage.setItem(KEY, JSON.stringify(look));
	} catch {
		// no storage here: it lasts as long as the page
	}
}
