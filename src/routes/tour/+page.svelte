<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import Uses from '#lib/components/tour/Uses.svelte';

	const about =
		'How to use Sketchroad: for learning, trips, projects, habits, and the plans an AI gave you, step by step with pictures.';
</script>

<svelte:head>
	<meta name="description" content={about} />
	<link rel="canonical" href="{page.url.origin}/tour" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Sketchroad" />
	<meta property="og:title" content="How to use Sketchroad" />
	<meta property="og:description" content={about} />
	<meta property="og:url" content="{page.url.origin}/tour" />
	<meta property="og:image" content="{page.url.origin}/social.png" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<PublicHeader signedIn={false} />
<main class="mx-auto max-w-6xl px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<Uses path={resolve('/tour')} />
</main>
