<script lang="ts">
	// The two ways to make a roadmap: written by hand, or out of a project's to-dos.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Choice from '#lib/components/app/Choice.svelte';

	let { value, projectId = '' }: { value: 'own' | 'project'; projectId?: string } = $props();
	const query = $derived(projectId ? `?project=${projectId}` : '');
	const ways = $derived([
		{
			value: 'own',
			label: 'Write your own',
			hint: 'Anything you want to learn or do, in as many stages as it takes',
			href: resolve('/(app)/roadmap/new') + query
		},
		{
			value: 'project',
			label: 'From a project',
			hint: 'Its to-dos become the stops, and ticking them off moves you on',
			href: resolve('/(app)/roadmap/edit') + query
		}
	]);
</script>

<div class="mb-10 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Kind of roadmap">
	{#each ways as w (w.value)}
		<Choice
			name="road-source"
			value={w.value}
			checked={value === w.value}
			mark
			class="gap-3.5 px-4 py-3.5"
			onchoose={() =>
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
				goto(w.href, { replaceState: true, reset: false })}
		>
			<span>
				<span class="block font-medium">{w.label}</span>
				<span class="mt-0.5 block text-sm text-muted-foreground">{w.hint}</span>
			</span>
		</Choice>
	{/each}
</div>
