// The app's vocabulary in one place, so labels and explanations stay consistent.
// Database names differ: Thread = project, Item = a note, to-do or question (LOOP).

export const terms = {
	today: {
		label: 'Today',
		hint: 'Write things down as they come up. What is due today, and anything unfinished from earlier days, is here.'
	},
	roadmap: {
		label: 'Roadmap',
		hint: 'The way to something you want to learn or do, in stages, so you see how far you are and what comes next.'
	},
	explore: {
		label: 'Explore',
		hint: 'Roads other people drew and published. Walk one, or make it yours.'
	},
	journal: {
		label: 'Journal',
		hint: 'What you wrote about the stops you reached: the story of your roads, to keep or to share.'
	},
	loops: {
		label: 'Open loops',
		one: 'open loop',
		hint: 'Every unfinished to-do and open question, from every project.'
	},
	projects: {
		label: 'Projects',
		one: 'project',
		hint: 'Anything you work on over days or weeks, with its own timeline.'
	},
	decisions: {
		label: 'Decisions',
		one: 'decision',
		hint: 'What you decided, and why.'
	},
	knowledge: {
		label: 'Knowledge',
		one: 'note',
		hint: 'Everything you’ve written, searchable.'
	},
	ask: {
		label: 'Ask',
		hint: 'Talk with your own AI, about your notes or anything else.'
	},
	activity: {
		label: 'Activity',
		hint: 'What you did, and when: kept even after the thing itself is deleted.'
	},
	importChat: {
		label: 'Import a chat',
		hint: 'Turn a chat into something you can use'
	}
} as const;

/** How each item type is named in the UI. */
export const itemNames = { NOTE: 'note', TODO: 'to-do', LOOP: 'question' } as const;
