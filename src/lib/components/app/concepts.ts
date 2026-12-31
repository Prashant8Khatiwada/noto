import TodayIcon from '#lib/components/app/icons/TodayIcon.svelte';
import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
import LoopsIcon from '#lib/components/app/icons/LoopsIcon.svelte';
import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
import KnowledgeIcon from '#lib/components/app/icons/KnowledgeIcon.svelte';
import { terms } from '#lib/terms.js';

/** The building blocks, with an example each, for onboarding and help. */
export const concepts = [
	{
		icon: TodayIcon,
		...terms.today,
		example: 'Write a note, "[] a to-do" or "? a question". Quick thoughts go in Notes, top right.',
		tone: 'bg-primary/10 text-primary'
	},
	{
		icon: ProjectsIcon,
		...terms.projects,
		example: 'Add #move-to-berlin to a line to file it into that project',
		tone: 'bg-violet-500/10 text-violet-600 dark:text-violet-300'
	},
	{
		icon: LoopsIcon,
		...terms.loops,
		example: '"? Does the lease allow pets" stays open until you answer it',
		tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
	},
	{
		icon: DecisionIcon,
		...terms.decisions,
		example: '"Rent in Kreuzberg, not Mitte: shorter commute, lower rent"',
		tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
	},
	{
		icon: KnowledgeIcon,
		...terms.knowledge,
		example: 'Give a note a title and +resources, and its project lists it under Reference',
		tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-300'
	}
];
