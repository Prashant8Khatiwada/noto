<script lang="ts">
	// Settings: four topics on the left, one of them on the right, in one narrow column so
	// that a name and its control are never far apart.
	import type { Snippet } from 'svelte';
	import Bell from '@lucide/svelte/icons/bell';
	import HardDrive from '@lucide/svelte/icons/hard-drive';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { resolve } from '$app/paths';
	import { cn } from '#lib/utils.js';

	type Props = {
		topic: 'Account' | 'Reminders' | 'AI' | 'Your data';
		/** a page inside a topic has a name of its own */
		title?: string;
		description?: string;
		children: Snippet;
	};
	let { topic, title = topic, description, children }: Props = $props();

	const settings = resolve('/(app)/settings');
	const topics = [
		{ label: 'Account', icon: UserRound, href: resolve('/(app)/account') },
		{ label: 'Reminders', icon: Bell, href: `${settings}?section=reminders` },
		{ label: 'AI', icon: Sparkles, href: `${settings}?section=ai` },
		{ label: 'Your data', icon: HardDrive, href: `${settings}?section=data` }
	];
</script>

<svelte:head><title>{title} · Settings · Sketchroad</title></svelte:head>

<div
	class="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-8 pt-2 md:grid-cols-[9.5rem_minmax(0,1fr)] md:pt-6"
>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
	<nav
		aria-label="Settings"
		class="flex flex-wrap gap-x-5 gap-y-1 md:sticky md:top-22 md:-ml-3 md:flex-col md:self-start"
	>
		{#each topics as t (t.label)}
			{@const on = t.label === topic}
			<a
				href={t.href}
				aria-current={on ? 'page' : undefined}
				class={cn(
					'flex items-center gap-2.5 rounded-lg py-2 text-[15px] leading-6 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:px-3',
					on
						? 'font-medium text-foreground md:bg-muted'
						: 'text-muted-foreground hover:text-foreground'
				)}
			>
				<t.icon class={cn('size-4 max-md:hidden', on && 'text-primary')} />
				{t.label}
			</a>
		{/each}
	</nav>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->

	<div class="min-w-0">
		<header class="mb-8">
			<h1 class="text-[1.75rem] leading-9 font-semibold tracking-tight">{title}</h1>
			{#if description}
				<p class="mt-2 text-[15px] leading-7 text-pretty text-muted-foreground">{description}</p>
			{/if}
		</header>
		<div class="grid grid-cols-[minmax(0,1fr)] gap-9">{@render children()}</div>
	</div>
</div>
