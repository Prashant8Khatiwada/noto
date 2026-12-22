<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import * as Empty from '#lib/components/ui/empty/index.js';

	type Props = {
		icon?: Component<{ class?: string }>;
		title?: string;
		description?: string;
		/** sm: one muted line, no box (side columns) */
		size?: 'default' | 'sm';
		/** Buttons etc. */
		children?: Snippet;
	};
	let { icon: Icon, title, description, size = 'default', children }: Props = $props();
</script>

{#if size === 'sm'}
	<p class="text-sm text-muted-foreground">{title ?? description}</p>
{:else}
	<Empty.Root class="rounded-xl border border-dashed">
		<Empty.Header>
			{#if Icon}<Empty.Media variant="icon"><Icon /></Empty.Media>{/if}
			{#if title}<Empty.Title>{title}</Empty.Title>{/if}
			{#if description}<Empty.Description>{description}</Empty.Description>{/if}
		</Empty.Header>
		{#if children}<Empty.Content>{@render children()}</Empty.Content>{/if}
	</Empty.Root>
{/if}
