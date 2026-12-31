<script lang="ts">
	// What can be done with a stop or step of one's own road, right where it's read.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import CopySub from '#lib/components/app/CopySub.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import type { CopyAs } from '#lib/copy.js';
	import { cn } from '#lib/utils.js';
	import { postRoad } from './post.js';

	type Props = {
		roadId: string;
		node: { id: string; title: string; children: unknown[] };
		/** a whole stop, not a line in it */
		stop?: boolean;
		copy: (as: CopyAs) => string;
		class?: string;
	};
	let { roadId, node, stop = false, copy, class: className }: Props = $props();

	async function remove() {
		const yes = await confirm({
			title: `Delete “${node.title}”?`,
			description: stop
				? 'The stop goes, with its steps, its page and its quiz. What you wrote in your journal stays.'
				: node.children.length
					? 'It goes for good, with what’s under it.'
					: 'It goes for good.',
			confirmLabel: 'Delete',
			destructive: true
		});
		if (yes)
			await postRoad(
				resolve('/(app)/roadmap/[id]', { id: roadId }),
				'drop',
				{ node: node.id },
				stop ? 'Stop deleted' : 'Step deleted'
			);
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			<Button
				{...props}
				variant="ghost"
				size="icon-sm"
				class={cn('-my-0.5 shrink-0 text-muted-foreground', className)}
				aria-label="More for {node.title}"
			>
				<Ellipsis />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-48">
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with the stop -->
		<DropdownMenu.Item
			onSelect={() =>
				goto(`${resolve('/(app)/roadmap/[id]/edit', { id: roadId })}?stop=${node.id}`)}
		>
			<Pencil /> Edit
		</DropdownMenu.Item>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<CopySub get={copy} />
		<DropdownMenu.Separator />
		<DropdownMenu.Item variant="destructive" onSelect={remove}>
			<Trash2 />
			{stop ? 'Delete this stop…' : 'Delete…'}
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
