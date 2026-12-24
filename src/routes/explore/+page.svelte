<script lang="ts">
	import { resolve } from '$app/paths';
	import Explore from '#lib/components/share/Explore.svelte';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<meta name="description" content="Roadmaps people have drawn: walk one, or make it yours." />
</svelte:head>

<PublicHeader signedIn={false} />
<main class="mx-auto max-w-6xl px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<Explore path={resolve('/explore')} {...data} />
</main>
