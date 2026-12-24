<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import FolderOutput from '@lucide/svelte/icons/folder-output';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { postRoad } from './post.js';

	type Props = {
		road: { id: string; title: string; threadId: string | null };
		projects: { id: string; title: string }[];
	};
	let { road, projects }: Props = $props();

	let placing = $state(false);
	let target = $state('');
	let removal = $state<HTMLFormElement>();

	async function add() {
		const title = projects.find((p) => p.id === target)?.title;
		if (await postRoad(road.id, 'place', { threadId: target }, `Now in ${title}`)) placing = false;
	}
	async function remove() {
		const yes = await confirm({
			title: `Delete “${road.title}”?`,
			description: road.threadId
				? 'The roadmap goes for good. To-dos in its project stay.'
				: 'The roadmap goes for good, with what you ticked on it.',
			confirmLabel: 'Delete roadmap',
			destructive: true
		});
		if (yes) removal?.requestSubmit();
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			<Button
				{...props}
				variant="ghost"
				size="icon"
				class="text-muted-foreground"
				aria-label="More for {road.title}"
			>
				<Ellipsis />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-56">
		{#if road.threadId}
			<DropdownMenu.Item
				onSelect={() =>
					postRoad(
						road.id,
						'place',
						{ threadId: '' },
						'On its own again. The project keeps its to-dos.'
					)}
			>
				<FolderOutput /> Take out of the project
			</DropdownMenu.Item>
		{:else if projects.length}
			<DropdownMenu.Item onSelect={() => (placing = true)}>
				<FolderInput /> Show in a project…
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Separator />
		<DropdownMenu.Item variant="destructive" onSelect={remove}>
			<Trash2 /> Delete…
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
<form
	bind:this={removal}
	method="POST"
	action="{resolve('/(app)/roadmap/[id]', { id: road.id })}?/delete"
	hidden
	use:enhance
>
	<input type="hidden" name="confirm" value="1" />
</form>

<Dialog.Root bind:open={placing}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Show in a project</Dialog.Title>
			<Dialog.Description>
				The roadmap appears on that project’s Roadmap tab. Nothing else in the project changes.
			</Dialog.Description>
		</Dialog.Header>
		<Picker
			label="Project"
			bind:value={target}
			placeholder="Choose a project"
			options={projects.map((p) => ({ value: p.id, label: p.title }))}
		/>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (placing = false)}>Cancel</Button>
			<Button disabled={!target} onclick={add}>Show it there</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
