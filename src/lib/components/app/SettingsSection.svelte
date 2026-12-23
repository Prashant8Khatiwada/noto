<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	// One group of settings: rows on one surface (SettingRow), with a heading when
	// the page has more than one group.
	type Props = {
		title: string;
		/** the page's own title already says it */
		hideTitle?: boolean;
		description?: string;
		/** deleting things: the surface gets a red edge */
		danger?: boolean;
		children: Snippet;
	};
	let { title, hideTitle = false, description, danger = false, children }: Props = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id}>
	<div class={cn('mb-4', hideTitle && 'sr-only')}>
		<h2 {id} class="text-base font-semibold">{title}</h2>
		{#if description}
			<p class="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p>
		{/if}
	</div>
	<div
		class={cn(
			'divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/70 bg-card',
			danger && 'border-destructive/30'
		)}
	>
		{@render children()}
	</div>
</section>
