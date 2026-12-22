// The app's vocabulary in one place, so labels and explanations stay consistent.
// Database names differ: Thread = project, Item = a note, to-do or question (LOOP).

export const terms = {
	today: {
		label: 'Today',
		hint: 'Write things down as they come up. What is due today, and anything unfinished from earlier days, is here.'
	},
	loops: {
		label: 'Open loops',
		one: 'open loop',
		hint: 'Everything still unfinished: to-dos and open questions, from every project. They stay here until you close them.'
	},
	projects: {
		label: 'Projects',
		one: 'project',
		hint: 'Anything you work on over days or weeks: a move, a course, a job search. Each one collects its own notes, to-dos and decisions.'
	},
	decisions: {
		label: 'Decisions',
		one: 'decision',
		hint: 'What you decided and why, plus what you rejected. Set a revisit date to check later whether it still holds.'
	},
	knowledge: {
		label: 'Knowledge',
		one: 'note',
		hint: 'Every note and link you have written. Search finds anything: notes, to-dos, questions, decisions and projects.'
	}
} as const;

/** How each item type is named in the UI. */
export const itemNames = { NOTE: 'note', TODO: 'to-do', LOOP: 'question' } as const;
