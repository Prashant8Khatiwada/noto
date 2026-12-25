<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
</script>

<svelte:head><title>{page.status} · Sketchroad</title></svelte:head>

<main class="grid min-h-screen place-items-center px-4">
	<div class="max-w-md text-center">
		<p class="text-sm font-medium text-muted-foreground">{page.status}</p>
		<h1 class="mt-1 text-2xl font-semibold tracking-tight">
			{page.status === 404
				? "This page isn't here"
				: (page.error?.message ?? 'Something went wrong')}
		</h1>
		<p class="mt-2 text-muted-foreground">
			{#if page.status === 404}
				{page.error?.message && page.error.message !== 'Not Found'
					? page.error.message
					: 'It may have moved, or the link is wrong.'}
			{:else}
				Try again in a moment. If it keeps happening, mention this reference.
			{/if}
		</p>
		{#if page.error?.ref}
			<p class="mt-3 font-mono text-sm">ref {page.error.ref}</p>
		{/if}
		<Button href={resolve('/(app)/today')} class="mt-6">Back to Today</Button>
	</div>
</main>
