<script lang="ts">
	// "3 of 8 to-dos done" with a thin bar. Nothing when there are no to-dos.
	import { cn } from '#lib/utils.js';

	let { done, total, class: className }: { done: number; total: number; class?: string } = $props();
	const pct = $derived(total ? Math.round((done / total) * 100) : 0);
</script>

{#if total}
	<div class={cn('flex items-center gap-2.5', className)}>
		<div
			class="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={total}
			aria-valuenow={done}
			aria-label="To-dos done"
		>
			<div
				class={cn(
					'h-full rounded-full transition-[width]',
					pct === 100 ? 'bg-success' : 'bg-primary'
				)}
				style:width="{pct}%"
			></div>
		</div>
		<span class="shrink-0 text-xs text-muted-foreground tabular-nums">{done}/{total} done</span>
	</div>
{/if}
