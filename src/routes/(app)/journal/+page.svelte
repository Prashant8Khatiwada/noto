<script lang="ts">
	// Every page someone wrote about a stop, by road: the story of how they got there.
	import { resolve } from '$app/paths';
	import Milestone from '@lucide/svelte/icons/milestone';
	import List from '#lib/components/app/List.svelte';
	import Message from '#lib/components/app/Message.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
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

{#if roads.length}
	<div class="grid max-w-3xl gap-10">
		{#each roads as [key, pages] (key)}
			<Section title={pages[0].road} count={pages.length}>
				{#snippet action()}
					{#if pages[0].path}
						<!-- eslint-disable svelte/no-navigation-without-resolve -- the app's own addresses -->
						<Button variant="ghost" size="sm" class="text-muted-foreground" href={pages[0].path}>
							Open the road
						</Button>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				{/snippet}
				<List>
					{#each pages as p (p.id)}
						<li>
							<a
								href={resolve('/(app)/journal/[id]', { id: p.id })}
								class="flex items-start gap-4 px-5 py-4 transition outline-none hover:bg-muted/30 focus-visible:bg-muted/50"
							>
								<span class="min-w-0 flex-1">
									<span class="block font-hand text-xl leading-7 font-bold">{p.title}</span>
									{#if p.begins}
										<span class="mt-0.5 line-clamp-2 text-[15px] leading-6 text-muted-foreground">
											{p.begins}
										</span>
									{/if}
									<span class="mt-1.5 block text-xs text-muted-foreground">
										{p.stop === p.title ? '' : `${p.stop} · `}{dayLabel(p.day, data.today)}
									</span>
								</span>
								{#if p.photoId}
									<img
										src={resolve('/(app)/files/[id]', { id: p.photoId })}
										alt=""
										loading="lazy"
										class="size-18 shrink-0 rounded-lg border object-cover"
									/>
								{/if}
							</a>
						</li>
					{/each}
				</List>
			</Section>
		{/each}
	</div>
{:else}
	<Message
		title="Your journal starts at your first stop"
		description="When you finish a stop on a road, answer a few questions about it. They become a page here, to keep or to share."
	>
		<Button href={resolve('/(app)/roadmap')}><Milestone /> Go to your roads</Button>
	</Message>
{/if}
