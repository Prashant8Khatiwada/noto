<script lang="ts">
	import { resolve } from '$app/paths';
	import UseRoad from '#lib/components/tour/UseRoad.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.tour.id}
	<UseRoad tour={data.tour} path={resolve('/(app)/guide')} today={data.today} signedIn />
{/key}
