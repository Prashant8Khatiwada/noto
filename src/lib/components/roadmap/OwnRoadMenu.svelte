<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Eraser from '@lucide/svelte/icons/eraser';
	import Layers from '@lucide/svelte/icons/layers';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CopySub from '#lib/components/app/CopySub.svelte';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import { deleteProjectText } from '#lib/components/projects/delete.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';

	import { plainRoad, roadMarkdown, written, type CopyAs } from '#lib/copy.js';
	import type { OwnRoadmap } from '#lib/server/repositories/roadmaps.js';

	type Props = {
		road: Pick<OwnRoadmap, 'id' | 'title' | 'description' | 'stages'> & {
			thread: { slug: string };
		};
	};
	let { road }: Props = $props();
	let erasing = $state<HTMLFormElement>();
	let deleting = $state<HTMLFormElement>();

	async function erase() {
		const yes = await confirm({
			title: 'Remove only the roadmap?',
			description:
				'The drawing and what’s written on its stops go for good. The project stays, with its to-dos.',
			confirmLabel: 'Remove the roadmap',
			destructive: true
		});
		if (yes) erasing?.requestSubmit();
	}
	async function remove() {
		if (await confirm(deleteProjectText(road.title))) deleting?.requestSubmit();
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
	<DropdownMenu.Content align="end" class="w-60">
		<DropdownMenu.Item
			onSelect={() => goto(resolve('/(app)/projects/[slug]', { slug: road.thread.slug }))}
		>
			<Layers /> Open the project
		</DropdownMenu.Item>
		<CopySub
			label="Copy the roadmap"
			get={(as: CopyAs) => written(as, plainRoad(road, page.url.origin), roadMarkdown)}
		/>
		<DropdownMenu.Separator />
		<DropdownMenu.Item onSelect={erase}>
			<Eraser /> Remove only the roadmap…
		</DropdownMenu.Item>
		<DropdownMenu.Item variant="destructive" onSelect={remove}>
			<Trash2 /> Delete the project…
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
<form
	bind:this={erasing}
	method="POST"
	action="{resolve('/(app)/roadmap/[id]', { id: road.id })}?/delete"
	hidden
	use:enhance
>
	<input type="hidden" name="confirm" value="1" />
</form>
<form
	bind:this={deleting}
	method="POST"
	action="{resolve('/(app)/projects/[slug]', { slug: road.thread.slug })}?/delete"
	hidden
	use:enhance
>
	<input type="hidden" name="confirm" value="1" />
</form>
