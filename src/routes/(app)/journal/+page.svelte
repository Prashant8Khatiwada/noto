<script lang="ts">
	// Every page someone wrote about a stop, by road: the story of how they got there.
	import { resolve } from '$app/paths';
	import Milestone from '@lucide/svelte/icons/milestone';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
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
						<NotebookPen /> Write about it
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
							<Milestone /> Open the road
						</Button>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					{/if}
				{/snippet}
				<!-- the same cards as projects -->
				<ul class="grid grid-cols-1 gap-6 lg:grid-cols-2 2xl:grid-cols-3">
					{#each pages as p (p.id)}
						<li
							class="relative flex flex-col rounded-2xl border border-border/70 bg-card p-6 transition hover:border-primary/40 hover:shadow-sm sm:p-7"
						>
							<div class="flex items-start gap-5">
								<div class="min-w-0 flex-1">
									<a
										href={resolve('/(app)/journal/[id]', { id: p.id })}
										class="block text-lg leading-7 font-semibold tracking-tight text-pretty after:absolute after:inset-0 after:rounded-2xl"
									>
										{p.title}
									</a>
									<p class="mt-1.5 text-sm text-muted-foreground">
										{p.stop === p.title ? '' : `${p.stop} · `}{dayLabel(p.day, data.today)}
									</p>
								</div>
								{#if p.photoId}
									<img
										src={resolve('/(app)/files/[id]', { id: p.photoId })}
										alt=""
										loading="lazy"
										class="size-16 shrink-0 rounded-lg border object-cover"
									/>
								{/if}
								<PageMenu
									id={p.id}
									title={p.title}
									path={p.path}
									size="icon-sm"
									class="relative z-10 -mt-0.5 -mr-2 -ml-3 text-muted-foreground"
								/>
							</div>
							{#if p.begins}
								<p class="mt-5 line-clamp-3 text-[15px] leading-7 text-muted-foreground">
									{p.begins}
								</p>
							{/if}
							{#if p.points}
								<p class="mt-auto pt-6 text-sm text-muted-foreground tabular-nums">
									{p.points} points
								</p>
							{/if}
						</li>
					{/each}
				</ul>
			</Section>
		{/each}
	</div>
{:else if !data.unwritten.length}
	<Message
		title="Your journal starts at your first stop"
		description="When you finish a stop on a road, write about it, or answer a few questions. It becomes a page here, to keep or to share."
	>
		<Button href={resolve('/(app)/roadmap')}><Milestone /> Go to your roads</Button>
	</Message>
{/if}
