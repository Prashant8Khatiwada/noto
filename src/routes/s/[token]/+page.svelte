<script lang="ts">
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import ReadOnlyProject from '#lib/components/share/ReadOnlyProject.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.project.title} · Sketchroad</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<PublicHeader signedIn={data.signedIn} />

<main class="px-4 pt-8 pb-16 sm:px-6 lg:px-10">
	<ReadOnlyProject
		project={data.project}
		items={data.items}
		decisions={data.decisions}
		filesBase="/s/{data.token}/files/"
	/>
</main>
