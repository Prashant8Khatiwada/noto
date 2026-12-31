<script lang="ts">
	import { resolve } from '$app/paths';
	import Globe from '@lucide/svelte/icons/globe';
	import ImageIcon from '@lucide/svelte/icons/image';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import OwnRoad from '#lib/components/roadmap/OwnRoad.svelte';
	import OwnRoadMenu from '#lib/components/roadmap/OwnRoadMenu.svelte';
	import WalkTogether from '#lib/components/roadmap/WalkTogether.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const road = $derived(data.road);
</script>

<PageHeader title={road.title} description={road.description ?? undefined}>
	{#snippet meta()}
		<span class="tabular-nums">{road.done} of {road.total} done</span>
		{@const points = [...data.pages, ...data.quizzes].reduce((n, p) => n + p.points, 0)}
		{#if points}
			<span aria-hidden="true">·</span>
			<a
				href={resolve('/(app)/journal')}
				class="tabular-nums underline decoration-dotted underline-offset-4 hover:text-foreground"
			>
				{points} points
			</a>
		{/if}
		{#if road.fromSlug}
			<span aria-hidden="true">·</span>
			<span>
				from
				<a
					href={resolve('/r/[slug]', { slug: road.fromSlug })}
					class="underline decoration-dotted underline-offset-4 hover:text-foreground"
				>
					a roadmap by {road.fromAuthor}
				</a>
			</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="outline" href={resolve('/(app)/roadmap/[id]/edit', { id: road.id })}>
			<Pencil /> Edit
		</Button>
		<Button
			variant="outline"
			href="{resolve('/(app)/roadmap/publish')}?project={road.threadId}"
			title="Make it a page others can read"
		>
			<Globe />
			{data.published ? 'Published' : 'Publish'}
		</Button>
		<OwnRoadMenu {road} />
	{/snippet}
</PageHeader>
{#key road.id}
	<OwnRoad
		{road}
		questions={data.questions}
		today={data.today}
		people={data.together?.people}
		pages={data.pages}
		reading={data.reading}
		quizzes={data.quizzes}
	>
		{#snippet below()}
			{#if road.stages.length && road.stages.every((s) => s.done)}
				<div class="mb-14 flex flex-wrap items-center gap-x-6 gap-y-3">
					<p class="font-hand text-2xl leading-8 text-primary">You walked the whole road.</p>
					<Button href={resolve('/(app)/roadmap/[id]/keepsake', { id: road.id })}>
						<ImageIcon /> Keep it as a picture
					</Button>
				</div>
			{/if}
			<WalkTogether
				path={resolve('/(app)/roadmap/[id]', { id: road.id })}
				people={data.together?.people ?? []}
				invite={{ token: data.together?.token ?? null }}
			/>
		{/snippet}
	</OwnRoad>
{/key}
