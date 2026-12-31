<script lang="ts">
	import JournalWriter from '#lib/components/journal/JournalWriter.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.id}
	<JournalWriter
		draft="stop:{data.id}"
		tabTitle="Write about {data.stop}"
		road={data.road}
		stop={data.stop}
		place={data.place}
		back={data.path}
	/>
{/key}
