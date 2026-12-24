<script lang="ts">
	// Everything that can go on a project's Roadmap tab, from there.
	import Milestone from '@lucide/svelte/icons/milestone';
	import ListTodo from '@lucide/svelte/icons/list-todo';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Plus from '@lucide/svelte/icons/plus';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { postRoad } from './post.js';

	type Props = {
		projectId: string;
		/** the project has its own to-dos in order already */
		hasPath: boolean;
		/** roadmaps in no project yet */
		free: { id: string; title: string }[];
		variant?: 'ghost' | 'default';
	};
	let { projectId, hasPath, free, variant = 'ghost' }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved here -->
<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			<Button {...props} {variant}><Plus /> Add a roadmap</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="max-h-88 w-72">
		{#if !hasPath}
			<DropdownMenu.Item
				onSelect={() => goto(`${resolve('/(app)/roadmap/edit')}?project=${projectId}`)}
			>
				<ListTodo /> From this project’s to-dos
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Item
			onSelect={() => goto(`${resolve('/(app)/roadmap/new')}?project=${projectId}`)}
		>
			<PenLine /> Write a new one
		</DropdownMenu.Item>
		{#if free.length}
			<DropdownMenu.Separator />
			<DropdownMenu.Label class="text-xs font-normal text-muted-foreground">
				One you already have
			</DropdownMenu.Label>
			{#each free as r (r.id)}
				<DropdownMenu.Item
					onSelect={async () => {
						if (await postRoad(r.id, 'place', { threadId: projectId }, 'Added to this project'))
							await goto(`?view=roadmap&road=${r.id}`, { reset: false });
					}}
				>
					<Milestone /> <span class="truncate">{r.title}</span>
				</DropdownMenu.Item>
			{/each}
		{/if}
	</DropdownMenu.Content>
</DropdownMenu.Root>
