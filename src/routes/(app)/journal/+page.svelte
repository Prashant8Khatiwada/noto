<script lang="ts">
	// Every page someone wrote about a stop, by road: the story of how they got there.
	import { resolve } from '$app/paths';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import List from '#lib/components/app/List.svelte';
	import Message from '#lib/components/app/Message.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import PageMenu from '#lib/components/journal/PageMenu.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { POINTS } from '#lib/journal.js';
	import { terms } from '#lib/terms.js';
	import { dayLabel } from '#lib/utils/day.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const roads = $derived([...Map.groupBy(data.pages, (p) => p.roadmapId ?? p.road)]);
</script>

<PageHeader title={terms.journal.label} description={terms.journal.hint}>
	{#snippet meta()}
		{#if data.count}
			<span class="tabular-nums">{data.count} {data.count === 1 ? 'page' : 'pages'}</span>
			<span aria-hidden="true">·</span>
			<span class="tabular-nums">{data.points} points</span>
		{/if}
	{/snippet}
</PageHeader>

{#if data.unwritten.length}
	<Section title="Reached, not written about yet" class={roads.length ? 'mb-12' : ''}>
		<List>
			{#each data.unwritten as s (s.id)}
				<li class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
					<div class="min-w-0 flex-1">
						<p class="text-[15px] leading-6">{s.stop}</p>
						<p class="text-xs text-muted-foreground">{s.road}</p>
					</div>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with the stop -->
					<Button
						variant="outline"
						size="sm"
						href="{resolve('/(app)/journal/new')}?stop={s.id}"
						aria-label="Write about {s.stop}"
					>
						<JournalIcon /> Write about it
						<span class="text-muted-foreground tabular-nums">+{POINTS}</span>
					</Button>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</li>
			{/each}
		</List>
	</Section>
{/if}

{#if roads.length}
	<div class="grid gap-12">
		{#each roads as [key, pages] (key)}
			<Section title={pages[0].road} count={pages.length}>
				{#snippet action()}
					{#if pages[0].path}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- the app's own addresses -->
						<Button variant="outline" size="sm" href={pages[0].path}>
							<RoadmapIcon /> Open the road
						</Button>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				{/snippet}
				<List label="Pages about {pages[0].road}">
					{#each pages as p (p.id)}
						<li
							class="relative flex items-start gap-4 px-4 py-4 transition-colors hover:bg-muted/30 sm:gap-6 sm:px-5"
						>
							<div class="min-w-0 flex-1">
								<a
									href={resolve('/(app)/journal/[id]', { id: p.id })}
									class="block text-[15px] leading-6 font-medium text-pretty outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
								>
									{p.title}
								</a>
								{#if p.begins}
									<p class="mt-0.5 line-clamp-2 max-w-3xl text-sm leading-6 text-muted-foreground">
										{p.begins}
									</p>
								{/if}
								<p class="mt-1.5 text-xs text-muted-foreground tabular-nums">
									{[
										p.stop === p.title ? '' : p.stop,
										dayLabel(p.day, data.today),
										p.points ? `${p.points} points` : ''
									]
										.filter(Boolean)
										.join(' · ')}
								</p>
							</div>
							{#if p.photoId}
								<img
									src={resolve('/(app)/files/[id]', { id: p.photoId })}
									alt=""
									loading="lazy"
									class="size-16 shrink-0 rounded-lg border object-cover sm:h-18 sm:w-24"
								/>
							{/if}
							<PageMenu
								id={p.id}
								title={p.title}
								path={p.path}
								size="icon-sm"
								class="relative z-10 -mt-1 -mr-1.5 -ml-2 text-muted-foreground"
							/>
						</li>
					{/each}
				</List>
			</Section>
		{/each}
	</div>
{:else if !data.unwritten.length}
	<Message
		title="Your journal starts at your first stop"
		description="When you finish a stop on a road, write about it, or answer a few questions. It becomes a page here, to keep or to share."
	>
		<Button href={resolve('/(app)/roadmap')}><RoadmapIcon /> Go to your roads</Button>
	</Message>
{/if}
