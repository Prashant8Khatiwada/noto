/** What deleting a project asks, wherever it's done. */
export const deleteProjectText = (title: string) => ({
	title: `Delete “${title}”?`,
	description:
		'Its roadmap goes for good, with the steps you never touched. Notes, decisions and other to-dos are kept, just no longer in a project.',
	confirmLabel: 'Delete project',
	destructive: true
});
