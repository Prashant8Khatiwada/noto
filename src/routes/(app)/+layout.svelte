<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const nav = [
		{ route: '/(app)/today', match: '/today', label: 'Today' },
		{ route: '/(app)/threads', match: '/threads', label: 'Threads' },
		{ route: '/(app)/knowledge', match: '/knowledge', label: 'Knowledge' },
		{ route: '/(app)/decisions', match: '/decisions', label: 'Decisions' },
		{ route: '/(app)/open-loops', match: '/open-loops', label: 'Open loops' }
	] as const;
</script>

<div class="flex min-h-screen">
	<aside class="flex w-56 flex-col border-r px-3 py-4">
		<a href={resolve('/(app)/today')} class="mb-6 px-2 text-lg font-medium">Noto</a>
		<nav class="flex flex-col gap-1">
			{#each nav as item (item.route)}
				<a
					href={resolve(item.route)}
					class="rounded px-2 py-1.5 text-sm hover:bg-neutral-100
                 {page.url.pathname.startsWith(item.match) ? 'bg-neutral-100 font-medium' : ''}"
				>
					{item.label}
				</a>
			{/each}
		</nav>
		<div class="mt-auto border-t px-2 pt-3 text-xs text-neutral-500">
			<p class="truncate">{data.user.email}</p>
			<form method="POST" action={resolve('/logout')}>
				<button class="mt-1 underline">Log out</button>
			</form>
		</div>
	</aside>
	<main class="flex-1 px-8 py-6">{@render children()}</main>
</div>
