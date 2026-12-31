<script lang="ts">
	// A page of the journal, and beside it the picture to post.
	import { resolve } from '$app/paths';
	import Pencil from '@lucide/svelte/icons/pencil';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import JournalSheet from '#lib/components/journal/JournalSheet.svelte';
	import SharePicture from '#lib/components/journal/SharePicture.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const p = $derived(data.page);
</script>

<PageHeader title={p.road} tabTitle={p.article.title}>
	{#snippet meta()}
		<span>Stop {p.place} of {p.places}</span>
		{#if p.path}
			<span aria-hidden="true">·</span>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- the app's own address -->
			<a href={p.path} class="underline decoration-dotted underline-offset-4 hover:text-foreground">
				Open the road
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
		{#if p.points}
			<span aria-hidden="true">·</span>
			<span class="tabular-nums">{p.points} points</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="outline" href={resolve('/(app)/journal/[id]/edit', { id: p.id })}>
			<Pencil /> Edit
		</Button>
	{/snippet}
</PageHeader>

<div class="grid items-start gap-x-12 gap-y-12 xl:grid-cols-[minmax(0,1fr)_24rem]">
	<div class="min-w-0">
		<JournalSheet
			article={p.article}
			stop={p.stop}
			place={p.place}
			day={data.day}
			photo={p.photoId && resolve('/(app)/files/[id]', { id: p.photoId })}
		/>
		<div class="mt-6 max-w-3xl">
			<ConfirmAction
				action="?/delete"
				label="Delete this page"
				question="Delete this page?"
				description="What you wrote and its points are gone. The stop stays done."
				confirmLabel="Delete"
				success="Page deleted"
			/>
		</div>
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
