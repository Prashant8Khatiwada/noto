<script lang="ts">
	import { resolve } from '$app/paths';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import RoadArticle from '#lib/components/share/RoadArticle.svelte';
	import { readerTicks } from '#lib/components/share/ticks.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ticks = readerTicks();
</script>

<svelte:head>
	<title>Preview: {data.page.title} · Sketchroad</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<header
	class="sticky top-0 z-10 flex min-h-16 flex-wrap items-center gap-x-6 gap-y-2 border-b bg-background/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-10"
>
	<p class="min-w-0 flex-1 basis-64 text-sm">
		{#if data.same}
			This is what everyone can read now.
		{:else}
			Only you can see this. It’s exactly what will be public.
		{/if}
		{#if form?.publishError}<span class="text-destructive" role="alert">
				{form.publishError}
			</span>{/if}
	</p>
	<div class="flex items-center gap-2">
		<Button variant="outline" href="{resolve('/(app)/roadmap/publish')}?project={data.project}">
			Keep editing
		</Button>
		{#if !data.same}
			<Form action="?/publish">
				<input type="hidden" name="stamp" value={data.stamp} />
				<SubmitButton>{data.live ? 'Publish changes' : 'Publish'}</SubmitButton>
			</Form>
		{/if}
	</div>
</header>
<main class="px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<RoadArticle page={data.page} today={data.today} {ticks}>
		{#snippet aside(count: { done: number; total: number })}
			<div class="rounded-2xl border bg-card p-6">
				<p class="font-hand text-2xl leading-8">
					{count.done ? `${count.done} of ${count.total} done` : 'Walk it yourself'}
				</p>
				<p class="mt-1.5 text-sm leading-6 text-muted-foreground">
					Readers tick things off here and can add the roadmap to their own. Try it: in this preview
					nothing is kept.
				</p>
			</div>
		{/snippet}
	</RoadArticle>
</main>
