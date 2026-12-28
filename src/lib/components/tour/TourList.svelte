<script lang="ts">
	// The tours to pick from: each a few steps through one part of the app.
	import Check from '@lucide/svelte/icons/check';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { TOUR_GROUPS } from '#lib/tour-steps.js';
	import { guided, startTour } from './guided.svelte.js';
</script>

<Dialog.Root bind:open={guided.picking}>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>What do you want to see?</Dialog.Title>
			<Dialog.Description>Each takes a few seconds. /tour brings you back here.</Dialog.Description>
		</Dialog.Header>
		<div class="-mx-3 grid gap-x-6 gap-y-5 sm:grid-cols-2" data-tours>
			{#each TOUR_GROUPS as g (g.name)}
				<section aria-label={g.name}>
					<h3 class="px-3 text-sm font-medium text-muted-foreground">{g.name}</h3>
					<ul class="mt-1">
						{#each g.tours as t (t.id)}
							<li>
								<button
									type="button"
									data-tour-id={t.id}
									class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
									onclick={() => startTour(t.id)}
								>
									<span class="min-w-0 flex-1">
										<span class="block text-[15px] leading-6 font-medium">{t.name}</span>
										<span class="block text-[13px] leading-5 text-muted-foreground">{t.hint}</span>
									</span>
									{#if guided.seen.includes(t.id)}
										<Check class="size-4 shrink-0 text-primary" aria-label="Seen" />
									{/if}
								</button>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>
	</Dialog.Content>
</Dialog.Root>
