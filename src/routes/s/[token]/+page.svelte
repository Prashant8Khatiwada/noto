<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import ThemeToggle from '#lib/components/app/ThemeToggle.svelte';
	import ReadOnlyProject from '#lib/components/share/ReadOnlyProject.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.project.title} · Noto</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<header
	class="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-10"
>
	<span
		class="grid size-7 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground"
	>
		N
	</span>
	<span class="font-semibold">Noto</span>
	<span class="ml-auto flex items-center gap-2">
		<ThemeToggle />
		{#if data.signedIn}
			<Button href={resolve('/(app)/today')} variant="outline" size="sm">Open Noto</Button>
		{:else}
			<Button href={resolve('/(auth)/register')} size="sm">Try Noto</Button>
		{/if}
	</span>
</header>

<main class="px-4 pt-8 pb-16 sm:px-6 lg:px-10">
	<ReadOnlyProject
		project={data.project}
		items={data.items}
		decisions={data.decisions}
		filesBase="/s/{data.token}/files/"
	/>
</main>
