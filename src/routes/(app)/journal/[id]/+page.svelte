<script lang="ts">
	// A page of the journal, and beside it the picture to post.
	import { resolve } from '$app/paths';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import JournalSheet from '#lib/components/journal/JournalSheet.svelte';
	import PageMenu from '#lib/components/journal/PageMenu.svelte';
	import SharePicture from '#lib/components/journal/SharePicture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { longDayLabel } from '#lib/utils/day.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const p = $derived(data.page);
</script>

<PageHeader title={p.article.title}>
	{#snippet meta()}
		<span>{longDayLabel(data.day)}, {data.day.slice(0, 4)}</span>
		<span aria-hidden="true">·</span>
		{#if p.path}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- the app's own address -->
			<a href={p.path} class="font-medium text-primary underline-offset-4 hover:underline">
				{p.road}
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{:else}<span>{p.road}</span>{/if}
		<span aria-hidden="true">·</span>
		<span>Stop {p.place} of {p.places}{p.stop === p.article.title ? '' : `: ${p.stop}`}</span>
		{#if p.points}
			<span aria-hidden="true">·</span>
			<span class="tabular-nums">{p.points} points</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="outline" href={resolve('/(app)/journal/[id]/edit', { id: p.id })}>
			<Pencil /> Edit
		</Button>
		<PageMenu id={p.id} title={p.article.title} path={p.path} />
	{/snippet}
</PageHeader>

<div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]">
	<div class="min-w-0">
		<JournalSheet
			article={p.article}
			stop={p.stop}
			place={p.place}
			photo={p.photoId && resolve('/(app)/files/[id]', { id: p.photoId })}
		/>
	</div>
	{#key p.id}
		<SharePicture
			id={p.id}
			article={p.article}
			photo={!!p.photoId}
			version={p.updatedAt.getTime()}
		/>
	{/key}
</div>
