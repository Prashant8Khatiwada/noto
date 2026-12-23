<script lang="ts">
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import RoadArticle from '#lib/components/share/RoadArticle.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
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
	<RoadArticle page={data.page} filesBase="/r/{data.slug}/files/" today={data.today} />
</main>
