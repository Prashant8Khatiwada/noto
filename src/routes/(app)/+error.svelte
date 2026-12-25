<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { Button } from '#lib/components/ui/button/index.js';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head><title>{notFound ? 'Not found' : 'Error'} · Sketchroad</title></svelte:head>

<div class="flex flex-col items-center py-20 text-center">
	<div class="mb-4 rounded-full bg-muted p-3 text-muted-foreground">
		<TriangleAlert class="size-6" />
	</div>
	<p class="text-sm font-medium text-muted-foreground">{page.status}</p>
	<h1 class="mt-1 text-xl font-semibold">
		{notFound ? "We couldn't find that page" : 'Something went wrong'}
	</h1>
	<p class="mt-2 max-w-sm text-sm text-muted-foreground">
		{notFound
			? 'It may have been moved or deleted, or it belongs to another account.'
			: (page.error?.message ?? 'Please try again in a moment.')}
	</p>
	<Button href={resolve('/(app)/today')} class="mt-6">Back to Today</Button>
</div>
