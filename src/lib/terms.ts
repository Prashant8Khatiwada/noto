// The app's vocabulary in one place, so labels and explanations stay consistent.
// (Database names stay as they are: Thread = project, OpenLoop = task, Entry = note.)

export const terms = {
	today: {
		label: 'Today',
		hint: 'Your starting point: what is due, and where you left off in each project.'
	},
	projects: {
		label: 'Projects',
		one: 'project',
		hint: 'Anything you are working on over time: a course, an app, a job search, a trip. Each project keeps its own notes, tasks and decisions.'
	},
	tasks: {
		label: 'Tasks',
		one: 'task',
		hint: 'Things to do, follow up on, or find out. Give them a due date and they show up on Today. Questions you still need answered are tasks too.'
	},
	decisions: {
		label: 'Decisions',
		one: 'decision',
		hint: 'What you decided and why, plus what you rejected. Set a revisit date to check later whether it still holds.'
	},
	notes: {
		label: 'Notes',
		one: 'note',
		hint: 'What you learned, noticed or found while working. Each note belongs to a project, so you can pick up where you left off.'
	}
} as const;
