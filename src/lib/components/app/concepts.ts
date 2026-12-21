import Layers from '@lucide/svelte/icons/layers';
import ListChecks from '@lucide/svelte/icons/list-checks';
import Scale from '@lucide/svelte/icons/scale';
import NotebookPen from '@lucide/svelte/icons/notebook-pen';
import { terms } from '#lib/terms.js';

/** The four building blocks, with an example each, for onboarding and help. */
export const concepts = [
	{
		icon: Layers,
		...terms.projects,
		example: 'e.g. "Move to Berlin", "Learn SvelteKit", "Job search 2027"',
		tone: 'bg-primary/10 text-primary'
	},
	{
		icon: ListChecks,
		...terms.tasks,
		example: 'e.g. "Book flat viewing by Friday", "Ask HR about notice period"',
		tone: 'bg-violet-500/10 text-violet-600 dark:text-violet-300'
	},
	{
		icon: NotebookPen,
		...terms.notes,
		example: 'e.g. "Anmeldung needs the landlord\'s confirmation letter"',
		tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
	},
	{
		icon: Scale,
		...terms.decisions,
		example: 'e.g. "Rent in Kreuzberg, not Mitte: shorter commute, lower rent"',
		tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
	}
];
