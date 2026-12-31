<script lang="ts">
	import JournalWriter from '#lib/components/journal/JournalWriter.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<PageHeader title={data.stop} tabTitle="Write about {data.stop}">
	{#snippet meta()}<span>{data.road}</span>{/snippet}
</PageHeader>
{#key data.id}
	<JournalWriter draft="stop:{data.id}" stop={data.stop} place={data.place} back={data.path} />
{/key}
