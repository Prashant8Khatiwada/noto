<script lang="ts">
	// The first question of a new roadmap: what's it for? Every answer opens the same
	// editor; the examples only show how different a road can be.
	import { resolve } from '$app/paths';
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import ExploreIcon from '#lib/components/app/icons/ExploreIcon.svelte';
	import ImportIcon from '#lib/components/app/icons/ImportIcon.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { ROAD_STARTS } from '#lib/road-starts.js';
	import RoadLine from './RoadLine.svelte';

	let { projectId = '' }: { projectId?: string } = $props();
	const more = $derived(projectId ? `&project=${projectId}` : '');
	const path = resolve('/(app)/roadmap/new');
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
	const cards = [
		{
			start: 'empty',
			name: 'Anything at all',
			hint: 'An empty road. Every stop is a page for whatever belongs there.',
			stops: line([''])
		},
		...Object.entries(ROAD_STARTS).map(([start, s]) => ({
			start,
			name: s.name,
			hint: s.hint,
			stops: line(s.stops().map((x) => x.icon))
		}))
	];
	const from = $derived([
		// (projects you have are drawn from their Roadmap tab)
		{
			icon: ExploreIcon,
			name: 'A road someone else walked',
			hint: 'Find one in Explore and make it yours',
			href: resolve('/(app)/discover')
		},
		{
			icon: ClipboardPaste,
			name: 'A list you can paste',
			hint: 'From a document, a site or a book',
			href: `${path}?start=paste${more}`
		},
		{
			icon: ImportIcon,
			name: 'A chat with an AI',
			hint: 'Import it and choose “Make a roadmap”',
			href: resolve('/(app)/import') + (projectId ? `?project=${projectId}` : '')
		}
	]);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
<PageHeader
	title="Where does your road lead?"
	tabTitle="New roadmap"
	description="Pick something close and write over it, or begin with nothing. It becomes a project: every stop is something to do."
/>
<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
	{#each cards as c (c.start)}
		<li>
			<a
				href="{path}?start={c.start}{more}"
				class="group flex h-full flex-col rounded-2xl border bg-card px-5 pt-4 pb-5 transition-colors outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				<RoadLine stops={c.stops} plan />
				<span class="mt-3 font-hand text-xl leading-7 transition-colors group-hover:text-primary">
					{c.name}
				</span>
				<span class="mt-1 text-sm leading-6 text-muted-foreground">{c.hint}</span>
			</a>
		</li>
	{/each}
</ul>
<div class="mt-12">
	<Section title="Or draw it from">
		<ul class="grid gap-x-10 gap-y-2 md:grid-cols-3">
			{#each from as f (f.name)}
				<li>
					<a
						href={f.href}
						class="group flex items-start gap-3 rounded-lg py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						<f.icon class="mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
						<span>
							<span class="block font-medium group-hover:text-primary">{f.name}</span>
							<span class="block text-sm text-muted-foreground">{f.hint}</span>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</Section>
</div>
