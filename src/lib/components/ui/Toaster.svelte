<script lang="ts">
	import { fly } from 'svelte/transition';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import X from '@lucide/svelte/icons/x';
	import { toasts, dismiss } from './toast.svelte.js';
</script>

<div
	class="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
	aria-live="polite"
	role="status"
>
	{#each toasts as t (t.id)}
		<div
			transition:fly={{ y: 12, duration: 180 }}
			class="pointer-events-auto flex items-center gap-2 rounded-lg bg-zinc-900 px-3.5 py-2.5 text-sm text-white shadow-lg"
		>
			{#if t.tone === 'success'}
				<CircleCheck class="size-4 text-emerald-400" />
			{:else}
				<TriangleAlert class="size-4 text-amber-400" />
			{/if}
			<span>{t.message}</span>
			<button
				type="button"
				class="ml-1 rounded p-0.5 text-zinc-400 hover:text-white"
				aria-label="Dismiss"
				onclick={() => dismiss(t.id)}
			>
				<X class="size-3.5" />
			</button>
		</div>
	{/each}
</div>
