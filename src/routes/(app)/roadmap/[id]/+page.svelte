<script lang="ts">
	import { resolve } from '$app/paths';
	import FolderPlus from '@lucide/svelte/icons/folder-plus';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import OwnRoad from '#lib/components/roadmap/OwnRoad.svelte';
	import OwnRoadMenu from '#lib/components/roadmap/OwnRoadMenu.svelte';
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
		{#if road.thread}
			<span aria-hidden="true">·</span>
			<span>
				in
				<a
					href="{resolve('/(app)/projects/[slug]', {
						slug: road.thread.slug
					})}?view=roadmap&road={road.id}"
					class="underline decoration-dotted underline-offset-4 hover:text-foreground"
				>
					{road.thread.title}
				</a>
			</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="ghost" href={resolve('/(app)/roadmap/[id]/edit', { id: road.id })}>
			<Pencil /> Edit
		</Button>
		{#if !road.thread}
			<Button variant="outline" href="{resolve('/(app)/projects')}?from={road.id}">
				<FolderPlus /> Make a project of it
			</Button>
		{/if}
		<OwnRoadMenu {road} projects={data.projects} />
	{/snippet}
</PageHeader>
{#key road.id}<OwnRoad {road} today={data.today} />{/key}
