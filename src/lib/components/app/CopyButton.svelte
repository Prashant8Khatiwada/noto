<script lang="ts">
	// "Copy" as a button of its own, beside the thing it copies.
	import Copy from '@lucide/svelte/icons/copy';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { cn } from '#lib/utils.js';
	import type { CopyAs } from '#lib/copy.js';
	import CopyItems from './CopyItems.svelte';

	type Props = { name: string; get: (as: CopyAs) => string; class?: string };
	let { name, get, class: className }: Props = $props();
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			<Button
				{...props}
				variant="ghost"
				size="icon-xs"
				class={cn('shrink-0 text-muted-foreground', className)}
				aria-label="Copy {name}"
				title="Copy"
			>
				<Copy />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-44"><CopyItems {get} /></DropdownMenu.Content>
</DropdownMenu.Root>
