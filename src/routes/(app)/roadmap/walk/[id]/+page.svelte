<script lang="ts">
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import OwnRoad from '#lib/components/roadmap/OwnRoad.svelte';
	import WalkTogether from '#lib/components/roadmap/WalkTogether.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const road = $derived(data.road);
	const path = $derived(resolve('/(app)/roadmap/walk/[id]', { id: road.id }));
</script>

<PageHeader title={road.title} description={road.description ?? undefined}>
	{#snippet meta()}
		<span>{road.by}’s road</span>
		<span aria-hidden="true">·</span>
		<span class="tabular-nums">you did {road.done} of {road.total}</span>
	{/snippet}
</PageHeader>
{#key road.id}
	<OwnRoad {road} today={data.today} people={road.people} {path}>
		{#snippet below()}<WalkTogether {path} people={road.people} />{/snippet}
	</OwnRoad>
{/key}
