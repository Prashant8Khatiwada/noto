// The app's vocabulary in one place, so labels and explanations stay consistent.
// Database names differ: Thread = project, Item = a note, to-do or question (LOOP).

export const terms = {
	today: {
		label: 'Today',
		hint: 'Write things down as they come up. What is due today, and anything unfinished from earlier days, is here.'
	},
	roadmap: {
		label: 'Roadmap',
		hint: 'Your plans as roads. Every to-do is a stop, and the marker is where you are.'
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
	conversations: {
		label: 'Conversations',
		one: 'conversation',
		hint: 'Paste a chat. Get a plan you can walk.'
	}
} as const;

/** How each item type is named in the UI. */
export const itemNames = { NOTE: 'note', TODO: 'to-do', LOOP: 'question' } as const;
