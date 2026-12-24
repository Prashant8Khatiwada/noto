<script lang="ts">
	// The top of pages that people without an account can read.
	import { resolve } from '$app/paths';
	import ThemeToggle from '#lib/components/app/ThemeToggle.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	let { signedIn }: { signedIn: boolean } = $props();
</script>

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
		{#if signedIn}
			<Button href={resolve('/(app)/today')} variant="outline" size="sm">Open Noto</Button>
		{:else}
			<Button href={resolve('/(auth)/register')} size="sm">Try Noto</Button>
		{/if}
	</span>
</header>
