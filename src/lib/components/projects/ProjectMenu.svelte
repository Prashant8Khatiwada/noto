<script lang="ts">
	// The "⋯" menu for a project, the same on the list and on the project page.
	// Each choice posts the project's own form action.
	import Archive from '@lucide/svelte/icons/archive';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ExternalLink from '@lucide/svelte/icons/arrow-up-right';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Pin from '@lucide/svelte/icons/pin';
	import PinOff from '@lucide/svelte/icons/pin-off';
	import Share2 from '@lucide/svelte/icons/share-2';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { applyAction, deserialize } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import CopySub from '#lib/components/app/CopySub.svelte';
	import type { CopyAs } from '#lib/copy.js';
	import { deleteProjectText } from './delete.js';
	import { confirm } from '#lib/components/app/confirm.svelte.js';

	type Props = {
		project: { slug: string; title: string; pinned: boolean; status: string };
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
		if (result.type === 'redirect' && page.url.pathname === href) {
			// on the project's own page (e.g. after deleting it): follow the server
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- a server redirect
			await goto(result.location, { invalidateAll: true });
			if (success) toast.success(success);
		} else if (result.type === 'redirect') {
			// on the list: stay where you are
			await invalidateAll();
			if (success) toast.success(success);
		} else if (result.type === 'success') {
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

	async function remove() {
		const ok = await confirm(deleteProjectText(project.title));
		if (ok) await post('delete', { confirm: '1' }, 'Project deleted');
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="ghost"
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
				<Milestone /> Roadmap
			</DropdownMenu.Item>
		{/if}
		<CopySub label="Copy the project" get={whole} />
		{#if onedit}
			<DropdownMenu.Item onSelect={onedit}><Pencil /> Rename or describe…</DropdownMenu.Item>
		{/if}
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
		<DropdownMenu.Item variant="destructive" onSelect={remove}>
			<Trash2 /> Delete…
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
