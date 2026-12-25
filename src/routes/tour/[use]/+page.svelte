<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import UseRoad from '#lib/components/tour/UseRoad.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const address = $derived(`${page.url.origin}/tour/${data.tour.id}`);
</script>

<svelte:head>
	<meta name="description" content={data.tour.intro} />
	<link rel="canonical" href={address} />
	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="Sketchroad" />
	<meta property="og:title" content="{data.tour.name}: how to use Sketchroad" />
	<meta property="og:description" content={data.tour.intro} />
	<meta property="og:url" content={address} />
	<meta property="og:image" content="{page.url.origin}/social.png" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<PublicHeader signedIn={false} />
<main class="px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	{#key data.tour.id}
		<UseRoad tour={data.tour} path={resolve('/tour')} today={data.today} />
	{/key}
</main>
