<script lang="ts">
	// The road, and beside it the stop you're looking at: tick its steps, move it, finish it.
	import Pencil from '@lucide/svelte/icons/pencil';
	import Milestone from '@lucide/svelte/icons/milestone';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { inOrder } from '#lib/roadmap.js';
	import type { ItemRowData } from '#lib/server/repositories/items.js';
	import type { Day } from '#lib/utils/day.js';
	import AddRoad from './AddRoad.svelte';
	import RoadMap from './RoadMap.svelte';
	import { toStop } from './stops.js';
	import { resolve } from '$app/paths';

	let {
		items,
		questions,
		goal,
		today,
		projectId,
		free = []
	}: {
		items: ItemRowData[];
		questions: ItemRowData[];
		goal: string;
		today: Day;
		projectId: string;
		/** roadmaps in no project, offered when there is none here */
		free?: { id: string; title: string }[];
	} = $props();

	const stops = $derived(inOrder(items.map(toStop)));
	const here = $derived(stops.find((s) => !s.done)?.id ?? null);
	let picked = $state<string | null>(null);
	// what you picked, as long as it's there; otherwise where you are
	const current = $derived(items.find((i) => i.id === picked) ?? items.find((i) => i.id === here));

	let side = $state<HTMLElement>();
	function select(id: string) {
		picked = id;
		// on narrow screens the stop's details are above the road
		if (side && side.getBoundingClientRect().bottom < 0)
			side.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
</script>

{#if stops.length}
	<div class="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_21rem]">
		<RoadMap {stops} {goal} {today} selected={current?.id ?? null} onselect={select} />
		<aside
			bind:this={side}
			class="grid scroll-mt-20 gap-8 max-xl:order-first xl:sticky xl:top-22"
			aria-label="This stop"
		>
			{#if current}
				<Section title={current.id === here ? 'Your next stop' : 'This stop'}>
					{#snippet action()}
						{#if current.id !== here && here}
							<Button
								variant="ghost"
								size="sm"
								class="text-muted-foreground"
								onclick={() => (picked = null)}
							>
								Back to where I am
							</Button>
						{:else}
							<Button
								variant="ghost"
								size="sm"
								class="text-muted-foreground"
								href="{resolve('/(app)/roadmap/edit')}?project={projectId}"
							>
								<Pencil /> Edit the roadmap
							</Button>
						{/if}
					{/snippet}
					<List>
						{#key current.id}<ItemRow item={current} {today} showProject={false} />{/key}
					</List>
				</Section>
			{/if}
			{#if questions.length}
				<Section title="Still to find out" count={questions.length}>
					<List>
						{#each questions.slice(0, 4) as q (q.id)}
							<ItemRow item={q} {today} showProject={false} />
						{/each}
					</List>
				</Section>
			{/if}
		</aside>
	</div>
{:else}
	<EmptyState
		icon={Milestone}
		title="No roadmap here"
		description="See how far you are and what comes next. Good for a goal with stages; a project without any doesn't need one."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<AddRoad {projectId} hasPath={false} {free} variant="default" />
			<Button variant="outline" href="{resolve('/(app)/import')}?project={projectId}">
				From an AI chat
			</Button>
		</div>
	</EmptyState>
{/if}
