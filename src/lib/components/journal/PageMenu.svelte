<script lang="ts">
	// What else can be done with a page of the journal: the same menu on its card and on the page.
	import { deserialize } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';

	type Props = {
		id: string;
		title: string;
		/** its road, while they're still on it */
		path: string | null;
		size?: 'icon' | 'icon-sm';
		class?: string;
	};
	let { id, title, path, size = 'icon', class: className }: Props = $props();
	const href = $derived(resolve('/(app)/journal/[id]', { id }));

	async function remove() {
		const yes = await confirm({
			title: 'Delete this page?',
			description: 'What you wrote and its points are gone. The stop stays done.',
			confirmLabel: 'Delete',
			destructive: true
		});
		if (!yes) return;
		const body = new FormData();
		body.set('confirm', '1');
		try {
			const res = await fetch(`${href}?/delete`, {
				method: 'POST',
				body,
				headers: { 'x-sveltekit-action': 'true' }
			});
			const result = deserialize(await res.text());
			if (result.type !== 'redirect') throw new Error('Not deleted');
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- where the server leads
			await goto(result.location);
			await invalidateAll();
			if (!result.location.startsWith('/login')) toast.success('Page deleted');
		} catch {
			toast.error('That did not work. Try again.');
		}
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant={size === 'icon' ? 'outline' : 'ghost'}
				{size}
				class={className}
				aria-label="More for {title}"
			>
				<Ellipsis />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-48">
		<DropdownMenu.Item onSelect={() => goto(resolve('/(app)/journal/[id]/edit', { id }))}>
			<Pencil /> Edit
		</DropdownMenu.Item>
		{#if path}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the app's own address -->
			<DropdownMenu.Item onSelect={() => goto(path)}>
				<RoadmapIcon /> Open the road
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Separator />
		<DropdownMenu.Item variant="destructive" onSelect={remove}>
			<Trash2 /> Delete…
		</DropdownMenu.Item>
	</DropdownMenu.Content>
</DropdownMenu.Root>
