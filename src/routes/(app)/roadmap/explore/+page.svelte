<script lang="ts">
	import { resolve } from '$app/paths';
	import Explore from '#lib/components/share/Explore.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Explore
	path={resolve('/(app)/roadmap/explore')}
	roads={data.roads}
	more={data.more}
	query={data.query}
	signedIn
/>
