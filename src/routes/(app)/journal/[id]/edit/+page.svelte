<script lang="ts">
	import { resolve } from '$app/paths';
	import JournalWriter from '#lib/components/journal/JournalWriter.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const p = $derived(data.page);
</script>

<PageHeader title={p.stop} tabTitle="Edit {p.article.title}">
	{#snippet meta()}<span>{p.road}</span>{/snippet}
</PageHeader>
{#key p.id}
	<JournalWriter
		draft="page:{p.id}:{p.updatedAt.getTime()}"
		stop={p.stop}
		place={p.place}
		answers={p.answers}
		photoId={p.photoId}
		back={resolve('/(app)/journal/[id]', { id: p.id })}
	/>
{/key}
