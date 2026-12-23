// App-wide UI switches, so one part of the page can open another
// (e.g. the search box opening sticky notes or the decision dialog).
export const ui = $state({
	palette: false,
	notes: false,
	deciding: false,
	shortcuts: false,
	help: false,
	// a note opened from the search box (kept while the popup closes)
	noteOpen: false,
	note: null as { id: string; body: string; createdAt?: Date } | null
});
