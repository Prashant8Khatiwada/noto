<script lang="ts">
	// The tour's front page: what do you want to do? And every part of the app in a line.
	import Play from '@lucide/svelte/icons/play';
	import { Button } from '#lib/components/ui/button/index.js';
	import { startTour } from './guided.svelte.js';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import RoadLine from '#lib/components/roadmap/RoadLine.svelte';
	import { PARTS, TOURS } from '#lib/tour.js';

	/** `path`: where the tour is, inside the app or outside */
	let { path, signedIn = false }: { path: string; signedIn?: boolean } = $props();
	const line = (icons: string[]) =>
		icons.map((icon, place) => ({
			id: String(place),
			body: '',
			day: null,
			done: false,
			steps: [],
			place,
			closed: null,
			icon
		}));
	const cards = TOURS.map((t) => ({ ...t, line: line(t.stops.map((s) => s.icon)) }));
</script>

<PageHeader
	title="What do you want to use it for?"
	tabTitle="How to use Sketchroad"
	description="Sketchroad does the same few things for very different plans. Pick yours: each is a short road through the app."
	actions={signedIn ? around : undefined}
/>
{#snippet around()}
	<Button onclick={() => startTour()}><Play /> Show me around</Button>
{/snippet}
<!-- eslint-disable svelte/no-navigation-without-resolve -- paths of this app -->
<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
	{#each cards as c (c.id)}
		<li>
			<a
				href="{path}/{c.id}"
				class="group flex h-full flex-col rounded-2xl border bg-card px-5 pt-4 pb-5 transition-colors outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<RoadLine stops={c.line} plan />
				<span class="mt-3 font-hand text-xl leading-7 transition-colors group-hover:text-primary">
					{c.name}
				</span>
				<span class="mt-1 text-sm leading-6 text-muted-foreground">{c.hint}</span>
			</a>
		</li>
	{/each}
</ul>
<div class="mt-14">
	<Section title="Every part, in a sentence">
		<dl class="grid gap-x-12 border-t md:grid-cols-2">
			{#each PARTS as p (p.name)}
				<div class="grid grid-cols-[8rem_minmax(0,1fr)] gap-4 border-b py-4">
					<dt class="font-medium">
						{#if signedIn}
							<a href={p.path} class="hover:text-primary">{p.name}</a>
						{:else}{p.name}{/if}
					</dt>
					<dd class="text-muted-foreground">{p.text}</dd>
				</div>
			{/each}
		</dl>
	</Section>
</div>
