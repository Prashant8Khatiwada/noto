<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';

	const notFound = $derived(page.status === 404);
</script>

<svelte:head><title>{notFound ? 'Not found' : 'Error'} · Noto</title></svelte:head>

<div class="flex flex-col items-center py-20 text-center">
	<div class="mb-4 rounded-full bg-zinc-100 p-3 text-zinc-500">
		<TriangleAlert class="size-6" />
	</div>
	<p class="text-sm font-medium text-zinc-400">{page.status}</p>
	<h1 class="mt-1 text-xl font-semibold">
		{notFound ? "We couldn't find that page" : 'Something went wrong'}
	</h1>
	<p class="mt-2 max-w-sm text-sm text-zinc-500">
		{notFound
			? 'It may have been moved or deleted, or it belongs to another account.'
			: (page.error?.message ?? 'Please try again in a moment.')}
	</p>
	<a href={resolve('/(app)/today')} class="btn btn-primary mt-6">Back to Today</a>
</div>
