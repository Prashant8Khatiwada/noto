<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Sun from '@lucide/svelte/icons/sun';
	import Layers from '@lucide/svelte/icons/layers';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Scale from '@lucide/svelte/icons/scale';
	import CircleDot from '@lucide/svelte/icons/circle-dot';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Menu from '@lucide/svelte/icons/menu';
	import X from '@lucide/svelte/icons/x';
	import Toaster from '#lib/components/ui/Toaster.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const nav = $derived([
		{ route: '/(app)/today', match: '/today', label: 'Today', icon: Sun, count: 0 },
		{ route: '/(app)/threads', match: '/threads', label: 'Threads', icon: Layers, count: 0 },
		{
			route: '/(app)/open-loops',
			match: '/open-loops',
			label: 'Open loops',
			icon: CircleDot,
			count: data.counts.openLoops
		},
		{
			route: '/(app)/decisions',
			match: '/decisions',
			label: 'Decisions',
			icon: Scale,
			count: data.counts.decisionsDue
		},
		{ route: '/(app)/knowledge', match: '/knowledge', label: 'Knowledge', icon: BookOpen, count: 0 }
	] as const);

	const initial = $derived((data.user.name ?? data.user.email).charAt(0).toUpperCase());

	let menuOpen = $state(false);
	afterNavigate(() => (menuOpen = false));
</script>

{#snippet sidebar()}
	<a href={resolve('/(app)/today')} class="flex items-center gap-2 px-3 py-1">
		<span
			class="grid size-7 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white"
		>
			N
		</span>
		<span class="text-base font-semibold tracking-tight">Noto</span>
	</a>

	<nav class="mt-6 flex flex-col gap-0.5" aria-label="Main">
		{#each nav as item (item.route)}
			{@const active = page.url.pathname.startsWith(item.match)}
			<a
				href={resolve(item.route)}
				aria-current={active ? 'page' : undefined}
				class={[
					'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
					active
						? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200'
						: 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900'
				]}
			>
				<item.icon class={['size-4', active ? 'text-brand-600' : 'text-zinc-400']} />
				<span class="flex-1">{item.label}</span>
				{#if item.count > 0}
					<span
						class="rounded-full bg-zinc-200 px-1.5 text-[11px] font-semibold text-zinc-700 tabular-nums"
					>
						{item.count}
					</span>
				{/if}
			</a>
		{/each}
	</nav>

	<div class="mt-auto flex items-center gap-2.5 border-t border-zinc-200 px-2 pt-4">
		<span
			class="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-700"
		>
			{initial}
		</span>
		<div class="min-w-0 flex-1">
			{#if data.user.name}<p class="truncate text-sm font-medium">{data.user.name}</p>{/if}
			<p class="truncate text-xs text-zinc-500">{data.user.email}</p>
		</div>
		<form method="POST" action={resolve('/logout')}>
			<button class="btn btn-ghost btn-sm" title="Log out" aria-label="Log out">
				<LogOut class="size-4" />
			</button>
		</form>
	</div>
{/snippet}

<div class="min-h-screen md:flex">
	<!-- Desktop sidebar -->
	<aside
		class="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-zinc-200 bg-zinc-100/70 px-3 py-5 md:flex"
	>
		{@render sidebar()}
	</aside>

	<!-- Mobile top bar -->
	<header
		class="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur md:hidden"
	>
		<a href={resolve('/(app)/today')} class="flex items-center gap-2 font-semibold">
			<span
				class="grid size-7 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white"
			>
				N
			</span>
			Noto
		</a>
		<button
			class="btn btn-ghost btn-sm"
			aria-label="Open menu"
			aria-expanded={menuOpen}
			onclick={() => (menuOpen = true)}
		>
			<Menu class="size-5" />
		</button>
	</header>

	{#if menuOpen}
		<div class="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
			<button
				class="absolute inset-0 bg-zinc-900/30"
				aria-label="Close menu"
				onclick={() => (menuOpen = false)}
			></button>
			<aside class="absolute inset-y-0 left-0 flex w-72 flex-col bg-zinc-50 px-3 py-5 shadow-xl">
				<button
					class="btn btn-ghost btn-sm absolute top-4 right-3"
					aria-label="Close menu"
					onclick={() => (menuOpen = false)}
				>
					<X class="size-5" />
				</button>
				{@render sidebar()}
			</aside>
		</div>
	{/if}

	<main class="min-w-0 flex-1">
		<div class="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">{@render children()}</div>
	</main>
</div>

<Toaster />

<svelte:window onkeydown={(e: KeyboardEvent) => e.key === 'Escape' && (menuOpen = false)} />
