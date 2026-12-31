<script lang="ts">
	// What can be done with a road in Explore without opening it: take it along, send it
	// to someone, or say that it shouldn't be there. One's own is changed or taken out.
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import CirclePlus from '@lucide/svelte/icons/circle-plus';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import Flag from '@lucide/svelte/icons/flag';
	import Link from '@lucide/svelte/icons/link';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { deserialize, enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { REPORT_REASONS } from '#lib/published.js';
	import type { ExploreRoad } from '#lib/server/repositories/explore.js';

	let { road, signedIn }: { road: ExploreRoad; signedIn: boolean } = $props();

	const read = $derived(resolve('/r/[slug]', { slug: road.slug }));
	const url = $derived(page.url.origin + read);
	const after = (path: string) =>
		signedIn ? path : `${resolve('/(auth)/login')}?next=${encodeURIComponent(path)}`;
	// every path here is built with resolve()
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	const to = (path: string) => () => void goto(path);

	let canShare = $state(false);
	onMount(() => (canShare = !!navigator.share));

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			toast.success('Link copied');
		} catch {
			toast.error('Could not copy the link.');
		}
	}
	async function share() {
		try {
			await navigator.share({ title: road.title, url });
		} catch {
			// changed their mind
		}
	}
	async function report(reason: string) {
		const body = new FormData();
		body.set('reason', reason);
		try {
			const res = await fetch(`${read}?/report`, {
				method: 'POST',
				body,
				headers: { 'x-sveltekit-action': 'true' }
			});
			const result = deserialize(await res.text());
			if (result.type === 'success') toast.success('Thank you. We’ve noted it.');
			else if (result.type === 'redirect') window.location.href = result.location;
			else {
				const why = result.type === 'failure' && result.data?.reportError;
				toast.error(typeof why === 'string' ? why : 'That did not work');
			}
		} catch {
			toast.error('Something went wrong. Please try again.');
		}
	}

	let hiding = $state<HTMLFormElement>();
	async function hide() {
		const yes = await confirm({
			title: 'Take it out of Explore?',
			description: 'It stays published: whoever has the link can still read it.',
			confirmLabel: 'Take it out'
		});
		if (yes) hiding?.requestSubmit();
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props }: { props: Record<string, unknown> })}
			<Button
				{...props}
				variant="ghost"
				size="icon-sm"
				class="text-muted-foreground"
				aria-label="More for {road.title}"
			>
				<Ellipsis />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="end" class="w-56">
		{#if road.project}
			<DropdownMenu.Item
				onSelect={to(`${resolve('/(app)/roadmap/publish')}?project=${road.project}`)}
			>
				<Pencil /> Change what’s published
			</DropdownMenu.Item>
		{:else if road.copy}
			<DropdownMenu.Item onSelect={to(resolve('/(app)/roadmap/[id]', { id: road.copy }))}>
				<RoadmapIcon /> Open your copy
			</DropdownMenu.Item>
		{:else}
			<DropdownMenu.Item
				onSelect={to(
					after(`${resolve('/(app)/roadmap/add')}?from=${encodeURIComponent(road.slug)}`)
				)}
			>
				<CirclePlus /> Add to my roadmaps
			</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Item onSelect={copy}><Link /> Copy the link</DropdownMenu.Item>
		{#if canShare}
			<DropdownMenu.Item onSelect={share}><Share2 /> Share…</DropdownMenu.Item>
		{/if}
		<DropdownMenu.Separator />
		{#if road.project}
			<DropdownMenu.Item onSelect={hide}><EyeOff /> Take it out of Explore…</DropdownMenu.Item>
		{:else if signedIn}
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger><Flag /> Report it</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent class="w-60">
					{#each REPORT_REASONS as r (r)}
						<DropdownMenu.Item onSelect={() => report(r)}>{r}</DropdownMenu.Item>
					{/each}
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
		{:else}
			<DropdownMenu.Item onSelect={to(after(read))}><Flag /> Report it</DropdownMenu.Item>
		{/if}
	</DropdownMenu.Content>
</DropdownMenu.Root>
{#if road.project}
	<form
		bind:this={hiding}
		method="POST"
		action="{resolve('/(app)/discover')}?/unlist"
		hidden
		use:enhance={() =>
			async ({ result, update }) => {
				await update();
				if (result.type === 'success') toast.success('It’s out of Explore');
				else toast.error('That did not work');
			}}
	>
		<input type="hidden" name="project" value={road.project} />
	</form>
{/if}
