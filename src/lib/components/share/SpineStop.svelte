<script lang="ts">
	// One stop on the road as it runs down a page: its ring on the line, and beside it
	// whatever belongs there. Used by the published page and by the page that makes it.
	import type { Snippet } from 'svelte';
	import { ring, shaky } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		number: number;
		done?: boolean;
		/** the next one to do */
		now?: boolean;
		/** not on the road: only its line is drawn */
		off?: boolean;
		id?: string;
		label: string;
		ontick?: () => void;
		children: Snippet;
	};
	let {
		number,
		done = false,
		now = false,
		off = false,
		id,
		label,
		ontick,
		children
	}: Props = $props();
	// a line that wavers a little, stretched to the height of the text beside it
	const wave = $derived(
		`M12 0C${12 + shaky(number) * 5} 30 ${12 + shaky(number + 9) * 5} 70 12 100`
	);
</script>

<li {id} class="relative scroll-mt-24 pb-14 pl-16 sm:pl-20">
	<svg
		viewBox="0 0 24 100"
		preserveAspectRatio="none"
		class="absolute top-0 left-2.5 h-full w-6"
		fill="none"
		aria-hidden="true"
	>
		<path
			d={wave}
			vector-effect="non-scaling-stroke"
			class={done
				? 'stroke-foreground'
				: 'stroke-muted-foreground/60 dark:stroke-muted-foreground/90'}
			stroke-width={done ? 3 : 1.75}
			stroke-dasharray={done ? undefined : '9 8 13 7 7 9 11 8'}
		/>
	</svg>
	{#if !off}
		<svelte:element
			this={ontick ? 'button' : 'span'}
			type={ontick ? 'button' : undefined}
			role={ontick ? 'checkbox' : 'presentation'}
			aria-checked={ontick ? done : undefined}
			aria-label={ontick ? label : undefined}
			title={ontick ? (done ? 'Not done after all' : 'Tick the whole stop') : undefined}
			onclick={ontick}
			class={cn(
				'absolute top-0 left-0 grid size-11 place-items-center rounded-full bg-background outline-none',
				ontick &&
					'transition-transform hover:scale-108 focus-visible:ring-3 focus-visible:ring-ring/50'
			)}
		>
			<svg
				viewBox="-22 -22 44 44"
				class="absolute inset-0 size-full overflow-visible"
				fill="none"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path
					d={ring(number * 7 - 4, 17)}
					class={now
						? 'stroke-primary'
						: done
							? 'stroke-foreground'
							: 'stroke-muted-foreground/70 dark:stroke-muted-foreground'}
					stroke-width={now || done ? 2.25 : 1.4}
				/>
				{#if done}
					<path
						d="M-8 1L-2 {7 + shaky(number)}L11 -11"
						class="stroke-foreground"
						stroke-width="2.75"
					/>
				{/if}
			</svg>
			{#if !done}
				<span
					class={cn(
						'relative translate-y-0.5 font-hand text-lg leading-none',
						now ? 'text-primary' : 'text-muted-foreground'
					)}
				>
					{number}
				</span>
			{/if}
		</svelte:element>
	{/if}
	{@render children()}
</li>
