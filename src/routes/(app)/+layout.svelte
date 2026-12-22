<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { afterNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Sun from '@lucide/svelte/icons/sun';
	import Layers from '@lucide/svelte/icons/layers';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import Scale from '@lucide/svelte/icons/scale';
	import Library from '@lucide/svelte/icons/library';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Settings from '@lucide/svelte/icons/settings';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Menu from '@lucide/svelte/icons/menu';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import HowItWorks from '#lib/components/app/HowItWorks.svelte';
	import StickyNotes from '#lib/components/items/StickyNotes.svelte';
	import ThemeToggle from '#lib/components/app/ThemeToggle.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// one sticky-notes button, in the right place for the screen (desktop on the server)
	const desktop = new MediaQuery('min-width: 768px', true);

	const nav = $derived([
		{ route: '/(app)/today', match: '/today', label: terms.today.label, icon: Sun, count: 0 },
		{
			route: '/(app)/open-loops',
			match: '/open-loops',
			label: terms.loops.label,
			icon: CircleDashed,
			count: data.counts.open
		},
		{
			route: '/(app)/projects',
			match: '/projects',
			label: terms.projects.label,
			icon: Layers,
			count: 0
		},
		{
			route: '/(app)/decisions',
			match: '/decisions',
			label: terms.decisions.label,
			icon: Scale,
			count: data.counts.decisionsDue
		},
		{
			route: '/(app)/knowledge',
			match: '/knowledge',
			label: terms.knowledge.label,
			icon: Library,
			count: 0
		}
	] as const);

	// On a project page, captured lines go into that project unless they say otherwise
	const initial = $derived((data.user.name ?? data.user.email).charAt(0).toUpperCase());

	let logoutForm = $state<HTMLFormElement>();
	let menuOpen = $state(false);
	let helpOpen = $state(false);
	afterNavigate(() => (menuOpen = false));
</script>

{#snippet logo()}
	<a href={resolve('/(app)/today')} class="flex items-center gap-2 font-semibold tracking-tight">
		<span
			class="grid size-7 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
		>
			N
		</span>
		Noto
	</a>
{/snippet}

{#snippet notes()}
	<StickyNotes notes={data.stickyNotes} projects={data.projects} today={data.today} />
{/snippet}

{#snippet sidebar()}
	<div class="px-2">{@render logo()}</div>

	<nav class="mt-6 grid gap-0.5" aria-label="Main">
		{#each nav as item (item.route)}
			{@const active = page.url.pathname.startsWith(item.match)}
			<a
				href={resolve(item.route)}
				aria-current={active ? 'page' : undefined}
				class={cn(
					'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
					active
						? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm ring-1 ring-sidebar-border'
						: 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground'
				)}
			>
				<item.icon class={cn('size-4', active ? 'text-primary' : 'text-muted-foreground')} />
				<span class="flex-1">{item.label}</span>
				{#if item.count > 0}
					<span
						class="min-w-5 rounded-full bg-primary/10 px-1.5 text-center text-[11px] font-semibold text-primary tabular-nums"
					>
						{item.count}
					</span>
				{/if}
			</a>
		{/each}
	</nav>

	<div class="mt-auto flex min-w-0 flex-col gap-1">
		<Button
			variant="ghost"
			class="justify-start text-muted-foreground"
			onclick={() => (helpOpen = true)}
		>
			<CircleHelp /> How Noto works
		</Button>
		<Button
			variant="ghost"
			href={resolve('/(app)/settings')}
			class={cn(
				'justify-start text-muted-foreground',
				page.url.pathname === '/settings' && 'bg-sidebar-accent text-foreground'
			)}
		>
			<Settings /> Settings
		</Button>

		<div class="flex min-w-0 items-center gap-1 border-t border-sidebar-border pt-3">
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-sidebar-accent/60"
				>
					<span
						class="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
					>
						{initial}
					</span>
					<span class="min-w-0 flex-1">
						{#if data.user.name}<span class="block truncate text-sm font-medium">
								{data.user.name}
							</span>{/if}
						<span class="block truncate text-xs text-muted-foreground">{data.user.email}</span>
					</span>
					<ChevronsUpDown class="size-4 text-muted-foreground" />
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="start" class="w-56">
					<DropdownMenu.Label class="truncate">{data.user.email}</DropdownMenu.Label>
					<DropdownMenu.Separator />
					<DropdownMenu.Item onSelect={() => goto(resolve('/(app)/settings'))}>
						<Settings /> Settings
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => logoutForm?.requestSubmit()}>
						<LogOut /> Log out
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
			<ThemeToggle />
		</div>
	</div>
{/snippet}

<div class="min-h-screen md:flex">
	<!-- Desktop sidebar -->
	<aside
		class="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 text-sidebar-foreground md:flex"
	>
		{@render sidebar()}
	</aside>

	<!-- Mobile top bar -->
	<header
		class="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur md:hidden"
	>
		{@render logo()}
		<div class="flex items-center gap-1">
			{#if !desktop.current}{@render notes()}{/if}
			<Button variant="ghost" size="icon" aria-label="Open menu" onclick={() => (menuOpen = true)}>
				<Menu class="size-5" />
			</Button>
		</div>
	</header>

	<Dialog.Root bind:open={menuOpen}>
		<Dialog.Content
			class="top-0 left-0 flex h-full max-w-72 translate-x-0 translate-y-0 flex-col rounded-none bg-sidebar px-3 py-5 text-sidebar-foreground md:hidden"
		>
			<Dialog.Title class="sr-only">Menu</Dialog.Title>
			{@render sidebar()}
		</Dialog.Content>
	</Dialog.Root>

	<main class="min-w-0 flex-1">
		<!-- sticky notes, top right on every page (in the top bar on phones) -->
		{#if desktop.current}
			<div class="flex justify-end px-8 pt-5">{@render notes()}</div>
		{/if}
		<div class="mx-auto max-w-5xl px-4 py-6 sm:px-8 md:pt-2">
			{@render children()}
		</div>
	</main>
</div>

<HowItWorks bind:open={helpOpen} />

<!-- Submitted from the account menu; logout must be a POST -->
<form bind:this={logoutForm} method="POST" action={resolve('/logout')} hidden></form>
