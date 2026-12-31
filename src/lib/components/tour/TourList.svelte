<script lang="ts">
	// The tours to pick from: the first minute, then one for each place in the menu, with the
	// name and picture it has there.
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Check from '@lucide/svelte/icons/check';
	import LoopsIcon from '#lib/components/app/icons/LoopsIcon.svelte';
	import ExploreIcon from '#lib/components/app/icons/ExploreIcon.svelte';
	import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
	import KnowledgeIcon from '#lib/components/app/icons/KnowledgeIcon.svelte';
	import ImportIcon from '#lib/components/app/icons/ImportIcon.svelte';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import Play from '@lucide/svelte/icons/play';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import SettingsIcon from '#lib/components/app/icons/SettingsIcon.svelte';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import TodayIcon from '#lib/components/app/icons/TodayIcon.svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { TOURS } from '#lib/tour-steps.js';
	import { guided, startTour } from './guided.svelte.js';

	const icons: Record<string, typeof TodayIcon> = {
		write: TodayIcon,
		chat: ImportIcon,
		draw: RoadmapIcon,
		walk: RoadmapIcon,
		journal: JournalIcon,
		loops: LoopsIcon,
		projects: ProjectsIcon,
		decisions: DecisionIcon,
		find: KnowledgeIcon,
		notes: StickyNote,
		explore: ExploreIcon,
		settings: SettingsIcon
	};
	const [first, ...parts] = TOURS;
	const seen = (id: string) => guided.seen.includes(id);
</script>

{#snippet tick(id: string)}
	{#if seen(id)}<Check class="size-4 shrink-0 text-primary" aria-label="Seen" />{/if}
{/snippet}

<Dialog.Root bind:open={guided.picking}>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>Show me around</Dialog.Title>
			<Dialog.Description>Pick a place, and we’ll point out how it works.</Dialog.Description>
		</Dialog.Header>
		<div data-tours>
			<button
				type="button"
				data-tour-id={first.id}
				class="group flex w-full items-center gap-4 rounded-xl border border-primary/40 bg-primary/6 p-4 text-left transition-colors outline-none hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50"
				onclick={() => startTour(first.id)}
			>
				<span
					class="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
				>
					<Play class="size-4 fill-current" aria-hidden="true" />
				</span>
				<span class="min-w-0 flex-1">
					<span class="block text-base leading-6 font-semibold">{first.name}</span>
					<span class="block text-sm text-muted-foreground">{first.hint}</span>
				</span>
				{@render tick(first.id)}
				<ArrowRight class="size-4 shrink-0 text-primary" aria-hidden="true" />
			</button>
			<!-- down the first column, then the second: the order of the menu -->
			<ul
				class="-mx-3 mt-4 grid gap-x-4 gap-y-1 sm:grid-flow-col sm:grid-cols-2"
				style:grid-template-rows="repeat({Math.ceil(parts.length / 2)}, auto)"
				aria-label="Parts of the app"
			>
				{#each parts as t (t.id)}
					{@const Icon = icons[t.id] ?? TodayIcon}
					<li>
						<button
							type="button"
							data-tour-id={t.id}
							class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
							onclick={() => startTour(t.id)}
						>
							<Icon class="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
							<span class="min-w-0 flex-1">
								<span class="block text-[15px] leading-6 font-medium">{t.name}</span>
								<span class="block text-[13px] leading-5 text-muted-foreground">{t.hint}</span>
							</span>
							{@render tick(t.id)}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	</Dialog.Content>
</Dialog.Root>
