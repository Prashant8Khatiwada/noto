<script lang="ts">
	import ThemeToggle from '#lib/components/app/ThemeToggle.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
	<div class="absolute top-4 right-4"><ThemeToggle /></div>
	<div class="mb-8 flex flex-col items-center text-center">
		<span
			class="grid size-10 place-items-center rounded-xl bg-primary text-lg font-bold text-primary-foreground shadow-sm"
		>
			N
		</span>
		<p class="mt-3 text-lg font-semibold tracking-tight">Noto</p>
		<p class="text-sm text-muted-foreground">Your projects, tasks and decisions, remembered.</p>
	</div>
	<div class="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm">{@render children()}</div>
</div>
