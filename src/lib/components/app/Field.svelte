<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	type Props = {
		label: string;
		/** Shown after the label in grey, e.g. "optional" */
		hint?: string;
		/** First message is shown, as returned by z.flattenError */
		errors?: string[];
		class?: string;
		children: Snippet;
	};
	let { label, hint, errors, class: cls, children }: Props = $props();
</script>

<label class={cn('grid gap-1.5', cls)}>
	<span class="text-sm font-medium">
		{label}
		{#if hint}<span class="font-normal text-muted-foreground">({hint})</span>{/if}
	</span>
	{@render children()}
	{#if errors?.[0]}<span class="text-xs text-destructive">{errors[0]}</span>{/if}
</label>
