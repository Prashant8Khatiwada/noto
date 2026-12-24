<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Compass from '@lucide/svelte/icons/compass';
	import { Button } from '#lib/components/ui/button/index.js';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import ReaderCard from '#lib/components/share/ReaderCard.svelte';
	import ReportRoad from '#lib/components/share/ReportRoad.svelte';
	import RoadArticle from '#lib/components/share/RoadArticle.svelte';
	import { readerTicks } from '#lib/components/share/ticks.svelte.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ticks = readerTicks(untrack(() => data.slug));
	onMount(() => ticks.load());
	const count = $derived(data.page.stops.length);
	const about = $derived(
		`A roadmap by ${data.page.author}, in ${count} ${count === 1 ? 'stop' : 'stops'}.`
	);
</script>

<svelte:head>
	<title>{data.page.title} · Noto</title>
	<meta name="description" content={about} />
	<!-- what apps show for a link to it -->
	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="Noto" />
	<meta property="og:title" content={data.page.title} />
	<meta property="og:description" content={about} />
	<meta property="og:url" content="{page.url.origin}/r/{data.slug}" />
	<meta property="og:image" content="{page.url.origin}/r/{data.slug}/picture.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="The road to “{data.page.title}”, drawn by hand" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<PublicHeader signedIn={data.signedIn} />
<main class="px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<RoadArticle
		page={data.page}
		official={data.official}
		filesBase="/r/{data.slug}/files/"
		today={data.today}
		{ticks}
	>
		{#snippet aside(count: { done: number; total: number })}
			<ReaderCard
				{...count}
				slug={data.slug}
				signedIn={data.signedIn}
				copy={data.copy}
				project={data.project}
			/>
			<div class="mt-3 px-2">
				<Button variant="ghost" size="sm" class="text-muted-foreground" href={resolve('/explore')}>
					<Compass /> More roadmaps
				</Button>
				{#if !data.project}<ReportRoad slug={data.slug} signedIn={data.signedIn} {form} />{/if}
			</div>
		{/snippet}
	</RoadArticle>
</main>
