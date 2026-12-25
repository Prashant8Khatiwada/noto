<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Explore from '#lib/components/share/Explore.svelte';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const about = $derived(data.query.about ? `?about=${data.query.about}` : '');
	const text =
		'Roadmaps for learning, making and doing things, step by step. Read one, tick it off as you go, or make it your own.';
</script>

<svelte:head>
	<meta name="description" content={text} />
	<!-- one address for the list, however it's sorted; what someone searched for isn't a page -->
	<link rel="canonical" href="{page.url.origin}/explore{about}" />
	{#if data.query.q}<meta name="robots" content="noindex, follow" />{/if}
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Sketchroad" />
	<meta property="og:title" content="Roadmaps to follow, drawn by people" />
	<meta property="og:description" content={text} />
	<meta property="og:url" content="{page.url.origin}/explore" />
	<meta property="og:image" content="{page.url.origin}/social.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<PublicHeader signedIn={false} />
<main class="mx-auto max-w-6xl px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<Explore path={resolve('/explore')} {...data} />
</main>
