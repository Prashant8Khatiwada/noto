import Sun from '@lucide/svelte/icons/sun';
import Layers from '@lucide/svelte/icons/layers';
import CircleDashed from '@lucide/svelte/icons/circle-dashed';
import Scale from '@lucide/svelte/icons/scale';
import Library from '@lucide/svelte/icons/library';
import { terms } from '#lib/terms.js';

/** The building blocks, with an example each, for onboarding and help. */
export const concepts = [
	{
		icon: Sun,
		...terms.today,
		example: 'Write a note, "[] a to-do" or "? a question". Quick thoughts go in Notes, top right.',
		tone: 'bg-primary/10 text-primary'
	},
	{
		icon: Layers,
		...terms.projects,
		example: 'Add #move-to-berlin to a line to file it into that project',
		tone: 'bg-violet-500/10 text-violet-600 dark:text-violet-300'
	},
	{
		icon: CircleDashed,
		...terms.loops,
		example: '"? Does the lease allow pets" stays open until you answer it',
		tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
	},
	{
		icon: Scale,
		...terms.decisions,
		example: '"Rent in Kreuzberg, not Mitte: shorter commute, lower rent"',
		tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
	},
	{
		icon: Library,
		...terms.knowledge,
		example: 'Give a note a title and +resources, and its project lists it under Reference',
		tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-300'
	}
];
