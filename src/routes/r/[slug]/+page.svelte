<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ExploreIcon from '#lib/components/app/icons/ExploreIcon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import ReaderCard from '#lib/components/share/ReaderCard.svelte';
	import ReportRoad from '#lib/components/share/ReportRoad.svelte';
	import RoadArticle from '#lib/components/share/RoadArticle.svelte';
	import { readerTicks } from '#lib/components/share/ticks.svelte.js';
	import { NAME } from '#lib/brand.js';
	import { firstWords, jsonLd } from '#lib/seo.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ticks = readerTicks(untrack(() => data.slug));
	onMount(() => ticks.load());
	const count = $derived(data.page.stops.length);
	const about = $derived(
		`A roadmap by ${data.page.author}, in ${count} ${count === 1 ? 'stop' : 'stops'}.`
	);
	/** what the author says about it, or where it goes */
	const intro = $derived(
		firstWords(data.page.intro) ||
			firstWords(`${about} ${data.page.stops.map((s) => s.title).join(', ')}`)
	);
	const address = $derived(`${page.url.origin}/r/${data.slug}`);
	const facts = $derived(
		jsonLd({
			'@graph': [
				{
					'@type': 'Article',
					headline: data.page.title.slice(0, 110),
					description: intro,
					image: `${address}/picture.png`,
					mainEntityOfPage: address,
					...(data.publishedAt && { datePublished: data.publishedAt.toISOString() }),
					author: data.official
						? { '@type': 'Organization', name: NAME, url: `${page.url.origin}/` }
						: { '@type': 'Person', name: data.page.author },
					publisher: { '@type': 'Organization', name: NAME, url: `${page.url.origin}/` }
				},
				{
					'@type': 'BreadcrumbList',
					itemListElement: [
						{
							'@type': 'ListItem',
							position: 1,
							name: 'Roadmaps',
							item: `${page.url.origin}/explore`
						},
						{ '@type': 'ListItem', position: 2, name: data.page.title }
					]
				}
			]
		})
	);
</script>

<svelte:head>
	<title>{data.page.title}: a roadmap · Sketchroad</title>
	<meta name="description" content={intro} />
	<link rel="canonical" href={address} />
	<!-- what apps show for a link to it -->
	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="Sketchroad" />
	<meta property="og:title" content={data.page.title} />
	<meta property="og:description" content={intro} />
	<meta property="og:url" content={address} />
	<meta property="og:image" content="{address}/picture.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="The road to “{data.page.title}”, drawn by hand" />
	<meta name="twitter:card" content="summary_large_image" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped in jsonLd -->
	{@html facts}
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
					<ExploreIcon /> More roadmaps
				</Button>
				{#if !data.project}<ReportRoad slug={data.slug} signedIn={data.signedIn} {form} />{/if}
			</div>
		{/snippet}
	</RoadArticle>
</main>
