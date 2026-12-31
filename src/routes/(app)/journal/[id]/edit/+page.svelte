<script lang="ts">
	import { resolve } from '$app/paths';
	import JournalWriter from '#lib/components/journal/JournalWriter.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const p = $derived(data.page);
</script>

{#key p.id}
	<JournalWriter
		draft="page:{p.id}:{p.updatedAt.getTime()}"
		tabTitle="Edit {p.article.title}"
		road={p.road}
		stop={p.stop}
		place={p.place}
		editing
		answers={p.answers}
		photoId={p.photoId}
		back={resolve('/(app)/journal/[id]', { id: p.id })}
	/>
{/key}
