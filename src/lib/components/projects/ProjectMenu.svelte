<script lang="ts">
	// The "⋯" menu for a project, the same on the list and on the project page.
	// Each choice posts the project's own form action.
	import Archive from '@lucide/svelte/icons/archive';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import History from '@lucide/svelte/icons/history';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ExternalLink from '@lucide/svelte/icons/arrow-up-right';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Pin from '@lucide/svelte/icons/pin';
	import PinOff from '@lucide/svelte/icons/pin-off';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { applyAction, deserialize } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import CopySub from '#lib/components/app/CopySub.svelte';
	import type { CopyAs } from '#lib/copy.js';
	import DeleteProject from './DeleteProject.svelte';

	type Props = {
		project: { id: string; slug: string; title: string; pinned: boolean; status: string };
		/** show "Open" (on the list) */
		showOpen?: boolean;
		onedit?: () => void;
		onshare?: () => void;
		size?: 'icon' | 'icon-sm';
		class?: string;
	};
	let {
		project,
		showOpen = false,
		onedit,
		onshare,
		size = 'icon',
		class: className
	}: Props = $props();

	const href = $derived(resolve('/(app)/projects/[slug]', { slug: project.slug }));
	const archived = $derived(project.status === 'ARCHIVED');

	/** Posts a form action of this project, as use:enhance would. */
	async function post(action: string, fields: Record<string, string>, success?: string) {
		const body = new FormData();
		for (const [k, v] of Object.entries(fields)) body.set(k, v);
		const res = await fetch(`${href}?/${action}`, {
			method: 'POST',
			body,
			headers: { 'x-sveltekit-action': 'true' }
		});
		const result = deserialize(await res.text());
		if (result.type === 'success') {
			await invalidateAll();
			if (success) toast.success(success);
		} else if (result.type === 'failure' || result.type === 'error') {
			toast.error('That did not work. Try again.');
			if (result.type === 'error') await applyAction(result);
		}
	}

	/** All of it: the road, to-dos, questions, notes and decisions. */
	async function whole(as: CopyAs) {
		const res = await fetch(`${href}/copy?as=${as}`);
		if (!res.ok || res.redirected) throw new Error('Not copied');
		return res.text();
	}

	let deleting = $state(false);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant={size === 'icon' ? 'outline' : 'ghost'}
				{size}
				class={className}
				aria-label="More for {project.title}"
			>
				<Ellipsis />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-52">
		{#if showOpen}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
			<DropdownMenu.Item onSelect={() => goto(href)}><ExternalLink /> Open</DropdownMenu.Item>
		{/if}
		{#if !archived}
			<DropdownMenu.Item
				onSelect={() =>
					post(
						'pin',
						{ pinned: project.pinned ? '' : '1' },
						project.pinned ? 'Unpinned' : 'Pinned to the sidebar'
					)}
			>
				{#if project.pinned}<PinOff /> Unpin{:else}<Pin /> Pin to sidebar{/if}
			</DropdownMenu.Item>
		{/if}
		{#if onshare}
			<DropdownMenu.Item onSelect={onshare}><Share2 /> Share…</DropdownMenu.Item>
		{/if}
		{#if !archived}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
			<DropdownMenu.Item onSelect={() => goto(`${href}?view=roadmap`)}>
				<RoadmapIcon /> Roadmap
			</DropdownMenu.Item>
		{/if}
		<CopySub label="Copy the project" get={whole} />
		{#if onedit}
			<DropdownMenu.Item onSelect={onedit}><Pencil /> Rename or describe…</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Item onSelect={() => goto(`${resolve('/(app)/activity')}?project=${project.id}`)}>
			<History /> Activity
		</DropdownMenu.Item>
		<DropdownMenu.Item
			onSelect={() =>
				post(
					'archive',
					{ archived: archived ? '' : '1' },
					archived ? 'Project restored' : 'Project archived'
				)}
		>
			{#if archived}<ArchiveRestore /> Restore{:else}<Archive /> Archive{/if}
		</DropdownMenu.Item>
		<DropdownMenu.Separator />
		<DropdownMenu.Item variant="destructive" onSelect={() => (deleting = true)}>
			<Trash2 /> Delete…
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
<DeleteProject bind:open={deleting} {project} />
