<script lang="ts">
	import Code from '@lucide/svelte/icons/code';
	// ⌘K: jump anywhere, open a project, or run an action, from the keyboard.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toggleMode } from 'mode-watcher';
	import { Command as CommandPrimitive } from 'bits-ui';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import Layers from '@lucide/svelte/icons/layers';
	import Library from '@lucide/svelte/icons/library';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import MoonStar from '@lucide/svelte/icons/moon-star';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Scale from '@lucide/svelte/icons/scale';
	import Search from '@lucide/svelte/icons/search';
	import Settings from '@lucide/svelte/icons/settings';
	import UserRound from '@lucide/svelte/icons/user-round';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import Sun from '@lucide/svelte/icons/sun';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import { Kbd } from '#lib/components/ui/kbd/index.js';
	import { terms } from '#lib/terms.js';
	import { recent } from './recent.svelte.js';
	import { ui } from './ui-state.svelte.js';

	let search = $state('');
	const projects = $derived(
		(page.data.projects ?? []) as { id: string; title: string; slug: string }[]
	);

	// a renamed or deleted project has a new address (or none): leave it out
	const recents = $derived(
		recent.items.filter(
			(r) =>
				r.kind !== 'project' ||
				projects.some((p) => r.href === resolve('/(app)/projects/[slug]', { slug: p.slug }))
		)
	);

	$effect(() => {
		if (!ui.palette) search = '';
	});

	function run(fn: () => unknown) {
		ui.palette = false;
		void fn();
	}
	// every href below is built with resolve()
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	const go = (href: string) => run(() => goto(href));

	const pages = [
		{ label: terms.today.label, href: resolve('/(app)/today'), icon: Sun, keys: 'G T' },
		{
			label: terms.loops.label,
			href: resolve('/(app)/open-loops'),
			icon: CircleDashed,
			keys: 'G O'
		},
		{ label: terms.projects.label, href: resolve('/(app)/projects'), icon: Layers, keys: 'G P' },
		{ label: terms.decisions.label, href: resolve('/(app)/decisions'), icon: Scale, keys: 'G D' },
		{ label: terms.knowledge.label, href: resolve('/(app)/knowledge'), icon: Library, keys: 'G K' },
		{
			label: terms.conversations.label,
			href: resolve('/(app)/conversations'),
			icon: MessagesSquare,
			keys: 'G C'
		},
		{ label: 'Settings', href: resolve('/(app)/settings'), icon: Settings, keys: '' },
		{ label: 'Account', href: resolve('/(app)/account'), icon: UserRound, keys: '' },
		{ label: 'API & webhooks', href: resolve('/(app)/developers'), icon: Code, keys: '' }
	];
</script>

{#snippet keys(k: string)}
	{#if k}
		<span class="ml-auto flex gap-1">
			{#each k.split(' ') as key (key)}<Kbd>{key}</Kbd>{/each}
		</span>
	{/if}
{/snippet}

<Dialog.Root bind:open={ui.palette}>
	<Dialog.Content
		size="default"
		showCloseButton={false}
		class="gap-0 overflow-hidden p-0 sm:top-[12vh] sm:translate-y-0"
	>
		<Dialog.Title class="sr-only">Command palette</Dialog.Title>
		<Dialog.Description class="sr-only">
			Go to a page, open a project or run an action
		</Dialog.Description>
		<Command.Root class="bg-transparent">
			<div class="flex items-center gap-2 border-b px-4">
				<Search class="size-4 shrink-0 text-muted-foreground" />
				<CommandPrimitive.Input
					bind:value={search}
					placeholder="Type a command or search…"
					class="h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
				/>
				<Kbd>Esc</Kbd>
			</div>
			<Command.List class="max-h-[min(60vh,26rem)] p-2">
				<Command.Group heading="Actions">
					<Command.Item
						onSelect={() =>
							run(() =>
								document.querySelector<HTMLTextAreaElement>('main textarea[name=text]')?.focus()
							)}
					>
						<PenLine /> Write something {@render keys('C')}
					</Command.Item>
					<Command.Item onSelect={() => run(() => (ui.notes = true))}>
						<StickyNote /> Sticky notes {@render keys('⌘ J')}
					</Command.Item>
					<Command.Item onSelect={() => run(() => (ui.deciding = true))}>
						<Scale /> Record a decision
					</Command.Item>
					<Command.Item onSelect={() => run(toggleMode)}>
						<MoonStar /> Switch light / dark
					</Command.Item>
					<Command.Item onSelect={() => run(() => (ui.shortcuts = true))}>
						<Keyboard /> Keyboard shortcuts {@render keys('?')}
					</Command.Item>
				</Command.Group>

				{#if recents.length}
					<Command.Group heading="Recent">
						{#each recents as r (r.href)}
							<Command.Item value="recent {r.label}" onSelect={() => go(r.href)}>
								{#if r.kind === 'project'}<Layers />{:else}<Scale />{/if}
								<span class="truncate">{r.label}</span>
							</Command.Item>
						{/each}
					</Command.Group>
				{/if}

				<Command.Group heading="Go to">
					{#each pages as p (p.href)}
						<Command.Item value="go {p.label}" onSelect={() => go(p.href)}>
							<p.icon />
							{p.label}
							{@render keys(p.keys)}
						</Command.Item>
					{/each}
				</Command.Group>

				{#if projects.length}
					<Command.Group heading={terms.projects.label}>
						{#each projects as p (p.id)}
							<Command.Item
								value="project {p.title} {p.slug}"
								onSelect={() => go(resolve('/(app)/projects/[slug]', { slug: p.slug }))}
							>
								<Layers /> <span class="truncate">{p.title}</span>
							</Command.Item>
						{/each}
					</Command.Group>
				{/if}
				{#if search.trim()}
					<Command.Group heading="Search" forceMount>
						<Command.Item
							value="search everything {search}"
							forceMount
							onSelect={() =>
								go(`${resolve('/(app)/knowledge')}?q=${encodeURIComponent(search.trim())}`)}
						>
							<Search /> Search everything for “{search.trim()}”
						</Command.Item>
					</Command.Group>
				{/if}
			</Command.List>
		</Command.Root>
	</Dialog.Content>
</Dialog.Root>
