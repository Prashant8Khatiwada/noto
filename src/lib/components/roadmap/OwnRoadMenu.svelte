<script lang="ts">
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Eraser from '@lucide/svelte/icons/eraser';
	import History from '@lucide/svelte/icons/history';
	import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CopySub from '#lib/components/app/CopySub.svelte';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import DeleteProject from '#lib/components/projects/DeleteProject.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';

	import { plainRoad, roadMarkdown, written, type CopyAs } from '#lib/copy.js';
	import type { OwnRoadmap } from '#lib/server/repositories/roadmaps.js';

	type Props = {
		road: Pick<OwnRoadmap, 'id' | 'title' | 'description' | 'stages'> & {
			threadId: string;
			thread: { slug: string; roadOnly: boolean };
		};
	};
	let { road }: Props = $props();
	let erasing = $state<HTMLFormElement>();
	let reviving = $state<HTMLFormElement>();
	let deleting = $state(false);
	const alone = $derived(road.thread.roadOnly);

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
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			<Button
				{...props}
				variant="outline"
				size="icon"
				class="text-muted-foreground"
				aria-label="More for {road.title}"
			>
				<Ellipsis />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-60">
		{#if alone}
			<DropdownMenu.Item onSelect={() => reviving?.requestSubmit()}>
				<ProjectsIcon /> Make it a project again
			</DropdownMenu.Item>
		{:else}
			<DropdownMenu.Item
				onSelect={() => goto(resolve('/(app)/projects/[slug]', { slug: road.thread.slug }))}
			>
				<ProjectsIcon /> Open the project
			</DropdownMenu.Item>
		{/if}
		<CopySub
			label="Copy the roadmap"
			get={(as: CopyAs) => written(as, plainRoad(road, page.url.origin), roadMarkdown)}
		/>
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved -->
		<DropdownMenu.Item
			onSelect={() => goto(`${resolve('/(app)/activity')}?project=${road.threadId}`)}
		>
			<History /> Activity
		</DropdownMenu.Item>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
		<DropdownMenu.Separator />
		{#if !alone}
			<DropdownMenu.Item onSelect={erase}>
				<Eraser /> Remove only the roadmap…
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Item variant="destructive" onSelect={() => (deleting = true)}>
			<Trash2 />
			{alone ? 'Delete the roadmap…' : 'Delete the project…'}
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
	bind:this={reviving}
	method="POST"
	action="{resolve('/(app)/projects/[slug]', { slug: road.thread.slug })}?/revive"
	hidden
	use:enhance
></form>
<DeleteProject bind:open={deleting} project={{ slug: road.thread.slug, title: road.title }} />
