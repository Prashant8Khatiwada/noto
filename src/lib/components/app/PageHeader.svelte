<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		/** Instead of the title as text: a heading with a FilterWord in it */
		heading?: Snippet;
		/** Browser tab title, if different from the heading */
		tabTitle?: string;
		/** At most one short sentence, for top-level pages */
		description?: string;
		/** Instead of a description: what the page shows, with FilterWords to change it */
		sentence?: Snippet;
		/** Small facts, separated by · */
		meta?: Snippet;
		/** Buttons on the right; at most one primary */
		actions?: Snippet;
	};
	let { title, heading, tabTitle, description, sentence, meta, actions }: Props = $props();
</script>

<svelte:head><title>{tabTitle ?? title} · Sketchroad</title></svelte:head>

<header class="mb-10">
	<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
		<div class="max-w-3xl min-w-0">
			<h1 class="text-[1.75rem] leading-9 font-semibold tracking-tight text-balance">
				{#if heading}{@render heading()}{:else}{title}{/if}
			</h1>
			{#if description}<p
					class="mt-3 max-w-2xl text-[15px] leading-7 text-pretty text-muted-foreground"
				>
					{description}
				</p>{/if}
			{#if sentence}
				<p class="mt-3 max-w-2xl text-[17px] leading-8 text-pretty text-muted-foreground">
					{@render sentence()}
				</p>
			{/if}
			{#if meta}
				<div
					class="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-sm text-muted-foreground"
				>
					{@render meta()}
				</div>
			{/if}
		</div>
		{#if actions}<div class="flex flex-wrap items-center gap-2 sm:shrink-0">
				{@render actions()}
			</div>{/if}
	</div>
</header>
