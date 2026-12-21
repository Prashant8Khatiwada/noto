<script lang="ts">
	import type { Snippet } from 'svelte';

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

<label class={['block', cls]}>
	<span class="label">
		{label}
		{#if hint}<span class="font-normal text-zinc-400">({hint})</span>{/if}
	</span>
	{@render children()}
	{#if errors?.[0]}<p class="mt-1 text-xs text-red-600">{errors[0]}</p>{/if}
</label>
