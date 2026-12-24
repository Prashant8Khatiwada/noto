<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Globe from '@lucide/svelte/icons/globe';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import OwnRoad from '#lib/components/roadmap/OwnRoad.svelte';
	import OwnRoadMenu from '#lib/components/roadmap/OwnRoadMenu.svelte';
	import WalkTogether from '#lib/components/roadmap/WalkTogether.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const road = $derived(data.road);
</script>

<PageHeader title={road.title} description={road.description ?? undefined}>
	{#snippet meta()}
		<span class="tabular-nums">{road.done} of {road.total} done</span>
		{#if road.fromSlug}
			<span aria-hidden="true">·</span>
			<span>
				from
				<a
					href={resolve('/r/[slug]', { slug: road.fromSlug })}
					class="underline decoration-dotted underline-offset-4 hover:text-foreground"
				>
					a roadmap by {road.fromAuthor}
				</a>
			</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="ghost" href={resolve('/(app)/roadmap/[id]/edit', { id: road.id })}>
			<Pencil /> Edit
		</Button>
		<Button
			variant="outline"
			href="{resolve('/(app)/roadmap/publish')}?project={road.threadId}"
			title="Make it a page others can read"
		>
			<Globe />
			{data.published ? 'Published' : 'Publish'}
		</Button>
		<Button variant="ghost" href={resolve('/(app)/projects/[slug]', { slug: road.thread.slug })}>
			Open project <ArrowRight />
		</Button>
		<OwnRoadMenu {road} />
	{/snippet}
</PageHeader>
{#key road.id}
	<OwnRoad {road} questions={data.questions} today={data.today} people={data.together?.people}>
		{#snippet below()}
			<WalkTogether
				path={resolve('/(app)/roadmap/[id]', { id: road.id })}
				people={data.together?.people ?? []}
				invite={{ token: data.together?.token ?? null }}
			/>
		{/snippet}
	</OwnRoad>
{/key}
