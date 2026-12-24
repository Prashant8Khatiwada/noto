<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import ReaderCard from '#lib/components/share/ReaderCard.svelte';
	import RoadArticle from '#lib/components/share/RoadArticle.svelte';
	import { readerTicks } from '#lib/components/share/ticks.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const ticks = readerTicks(untrack(() => data.slug));
	onMount(() => ticks.load());
</script>

<svelte:head>
	<title>{data.page.title} · Noto</title>
	<meta
		name="description"
		content="A roadmap by {data.page.author}, in {data.page.stops.length} stops."
	/>
</svelte:head>

<PublicHeader signedIn={data.signedIn} />
<main class="px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<RoadArticle page={data.page} filesBase="/r/{data.slug}/files/" today={data.today} {ticks}>
		{#snippet aside(count: { done: number; total: number })}
			<ReaderCard
				{...count}
				slug={data.slug}
				signedIn={data.signedIn}
				copy={data.copy}
				project={data.project}
			/>
		{/snippet}
	</RoadArticle>
</main>
