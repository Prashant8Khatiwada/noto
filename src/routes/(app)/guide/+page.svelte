<script lang="ts">
	import { resolve } from '$app/paths';
	import Uses from '#lib/components/tour/Uses.svelte';
</script>

<Uses path={resolve('/(app)/guide')} signedIn />
