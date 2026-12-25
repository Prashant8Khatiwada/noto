<script lang="ts">
	// Roads people published for others to find. The same page inside the app and outside.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Compass from '@lucide/svelte/icons/compass';
	import Search from '@lucide/svelte/icons/search';
	import { CATEGORIES, categoryLabel, categoryOf } from '#lib/categories.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadSketch from '#lib/components/roadmap/RoadSketch.svelte';
	import { pageStops } from '#lib/components/roadmap/stops.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import OfficialMark from './OfficialMark.svelte';
	import RoadCardMenu from './RoadCardMenu.svelte';
	import type { ExploreQuery, ExploreRoad } from '#lib/server/repositories/explore.js';

	type Props = {
		/** the page itself, for its own links */
		path: string;
		roads: ExploreRoad[];
		more: boolean;
		query: ExploreQuery;
		signedIn?: boolean;
	};
	let { path, roads, more, query, signedIn = false }: Props = $props();

	const link = (to: Partial<ExploreQuery>) => {
		const { q, about, sort, show } = { ...query, show: 0, ...to };
		const parts = [
			q && `q=${encodeURIComponent(q)}`,
			about && `about=${about}`,
			sort === 'taken' && 'sort=taken',
			show && `show=${show}`
		].filter(Boolean);
		return parts.length ? `${path}?${parts.join('&')}` : path;
	};
	const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);

	function search(e: SubmitEvent) {
		e.preventDefault();
		const q = new FormData(e.currentTarget as HTMLFormElement).get('q');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the page's own path
		void goto(link({ q: typeof q === 'string' ? q.trim() : '' }), { reset: false });
	}
</script>

<PageHeader
	title="Explore"
	tabTitle={query.about ? `${categoryLabel(query.about)} roadmaps` : 'Explore roadmaps'}
>
	{#snippet sentence()}
		Roads others have drawn about
		<FilterWord
			label="About"
			options={[
				{ label: 'Anything', word: 'anything', href: link({ about: '' }), active: !query.about },
				...CATEGORIES.map((c) => ({
					label: c.label,
					word: c.word,
					href: link({ about: c.id }),
					active: query.about === c.id
				}))
			]}
		/>,
		<FilterWord
			label="Order"
			options={[
				{ label: 'Newest first', word: 'newest first', value: 'new' as const },
				{ label: 'Most taken along', word: 'most taken along first', value: 'taken' as const }
			].map((o) => ({ ...o, active: query.sort === o.value, href: link({ sort: o.value }) }))}
		/>. Walk one, or make it yours.
	{/snippet}
</PageHeader>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the page's own path -->
<form action={path} role="search" class="relative mb-8 max-w-md" onsubmit={search}>
	<Search
		class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
	/>
	<Input
		name="q"
		value={query.q}
		maxlength={100}
		class="pl-9"
		placeholder="Where do you want to go?"
		aria-label="Search roadmaps"
		autocomplete="off"
	/>
	{#if query.about}<input type="hidden" name="about" value={query.about} />{/if}
	{#if query.sort === 'taken'}<input type="hidden" name="sort" value="taken" />{/if}
</form>

{#if roads.length}
	<ul class="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
		{#each roads as road (road.slug)}
			<li
				class="group relative flex flex-col overflow-hidden rounded-xl border bg-card transition hover:border-foreground/25 hover:shadow-md"
			>
				<div class="border-b px-3 py-4">
					<RoadSketch stops={pageStops(road)} />
				</div>
				<div class="flex flex-1 flex-col px-5 pt-4 pb-5">
					<div class="flex items-center justify-between gap-3">
						<p class="min-w-0 truncate font-hand text-[15px] leading-6 text-primary">
							by {road.author}{#if road.official}&nbsp;<OfficialMark />{/if}{road.project
								? ', that’s you'
								: ''}
						</p>
						<div class="relative z-1 -my-1 -mr-2"><RoadCardMenu {road} {signedIn} /></div>
					</div>
					<h2 class="text-lg leading-7 font-semibold text-pretty">
						<a
							href={resolve('/r/[slug]', { slug: road.slug })}
							class="transition-colors outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
						>
							{road.title}
						</a>
					</h2>
					<p class="mt-1 line-clamp-2 leading-6 text-muted-foreground">
						{road.stops.map((s) => s.title).join(', ')}
					</p>
					<p class="mt-auto pt-4 text-sm text-muted-foreground">
						{#if road.category}{categoryLabel(road.category)}&nbsp;·&nbsp;{/if}{road.stops.length}
						{road.stops.length === 1 ? 'stop' : 'stops'}{road.taken
							? ` · taken along by ${people(road.taken)}`
							: ''}{road.copy ? ' · in your roadmaps' : ''}
					</p>
				</div>
			</li>
		{/each}
	</ul>
	{#if more}
		<div class="mt-6">
			<Button variant="outline" href={link({ show: query.show + 24 })} data-sveltekit-noscroll>
				Show more
			</Button>
		</div>
	{/if}
{:else if query.q}
	<EmptyState
		icon={Compass}
		title="No road there yet"
		description="Nobody has published one about “{query.q}”{query.about
			? ` in ${categoryLabel(query.about)}`
			: ''}. You could be the first."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<Button href={resolve('/(app)/roadmap/new')}>Draw it</Button>
			<Button variant="outline" href={link({ q: '', about: '' })}>See all</Button>
		</div>
	</EmptyState>
{:else if query.about}
	<EmptyState
		icon={Compass}
		title="No road there yet"
		description="Nobody has published one about {categoryOf(query.about)
			?.word} yet. You could be the first."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<Button href={resolve('/(app)/roadmap/new')}>Draw it</Button>
			<Button variant="outline" href={link({ about: '' })}>See all</Button>
		</div>
	</EmptyState>
{:else}
	<EmptyState
		icon={Compass}
		title="Nobody has been here yet"
		description="Publish a roadmap with “Show it in Explore” on, and it’s the first one here."
	/>
{/if}
