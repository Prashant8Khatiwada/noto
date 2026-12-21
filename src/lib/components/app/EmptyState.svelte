<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import * as Empty from '#lib/components/ui/empty/index.js';

	type Props = {
		icon: Component<{ class?: string }>;
		title: string;
		description?: string;
		/** Buttons etc. */
		children?: Snippet;
	};
	let { icon: Icon, title, description, children }: Props = $props();
</script>

<Empty.Root class="rounded-xl border border-dashed bg-card/50">
	<Empty.Header>
		<Empty.Media variant="icon"><Icon /></Empty.Media>
		<Empty.Title>{title}</Empty.Title>
		{#if description}<Empty.Description>{description}</Empty.Description>{/if}
	</Empty.Header>
	{#if children}<Empty.Content>{@render children()}</Empty.Content>{/if}
</Empty.Root>
