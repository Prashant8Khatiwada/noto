// App-wide UI switches, so one part of the page can open another
// (e.g. the command palette opening sticky notes or the decision dialog).
export const ui = $state({
	palette: false,
	notes: false,
	deciding: false,
	shortcuts: false
});
