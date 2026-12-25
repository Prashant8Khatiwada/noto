<script lang="ts">
	// Settings: a menu of topics on the left, one topic at a time on the right,
	// centred on the page.
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import Bell from '@lucide/svelte/icons/bell';
	import Code from '@lucide/svelte/icons/code';
	import HardDrive from '@lucide/svelte/icons/hard-drive';
	import Plug from '@lucide/svelte/icons/plug';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { cn } from '#lib/utils.js';

	let { title, description, children }: { title: string; description?: string; children: Snippet } =
		$props();

	const settings = resolve('/(app)/settings');
	const topics = [
		{ label: 'AI assistant', icon: Sparkles, href: settings },
		{ label: 'ChatGPT & Claude', icon: Plug, href: resolve('/(app)/connections') },
		{ label: 'Reminders', icon: Bell, href: `${settings}?section=reminders` },
		{ label: 'Your data', icon: HardDrive, href: `${settings}?section=data` },
		{ label: 'Account', icon: UserRound, href: resolve('/(app)/account') },
		{ label: 'API & webhooks', icon: Code, href: resolve('/(app)/developers') }
	];
</script>

<svelte:head><title>{title} · Settings · Sketchroad</title></svelte:head>

<div
	class="mx-auto grid max-w-5xl gap-x-16 gap-y-8 pt-2 md:grid-cols-[11.5rem_minmax(0,1fr)] md:pt-6"
>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
	<nav
		aria-label="Settings"
		class="flex gap-1 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 md:sticky md:top-22 md:flex-col md:self-start"
	>
		{#each topics as t (t.label)}
			{@const on = t.label === title}
			<a
				href={t.href}
				aria-current={on ? 'page' : undefined}
				class={cn(
					'flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm whitespace-nowrap transition-colors',
					on
						? 'bg-primary/10 font-medium text-foreground'
						: 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
				)}
			>
				<t.icon class={cn('size-4', on && 'text-primary')} />
				{t.label}
			</a>
		{/each}
	</nav>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->

	<div class="min-w-0">
		<header class="mb-8">
			<h1 class="text-2xl font-semibold tracking-tight">{title}</h1>
			{#if description}
				<p class="mt-2 max-w-xl text-[15px] leading-7 text-pretty text-muted-foreground">
					{description}
				</p>
			{/if}
		</header>
		<div class="grid grid-cols-[minmax(0,1fr)] gap-12">{@render children()}</div>
	</div>
</div>
