<script lang="ts">
	// A roadmap at a glance: the same pencil and ink as the big one, on one line.
	import { isRoadIcon } from '#lib/road-icons.js';
	import { ring, shaky, type Stop } from '#lib/roadmap.js';

	import RoadIcon from './RoadIcon.svelte';

	type Props = {
		stops: Stop[];
		/** bigger, with their pictures, and nobody on the way yet */
		plan?: boolean;
	};
	let { stops, plan = false }: Props = $props();

	// drawn at the size it has, so rings and pen stay the same on a wide screen
	let width = $state(0);
	const W = $derived(width || 600);
	const H = $derived(plan ? 64 : 44);
	const here = $derived(plan ? -1 : stops.findIndex((s) => !s.done));
	// it begins at the first stop; after the last one it goes on to the goal
	const edge = $derived(plan ? 18 : 12);
	const at = $derived(
		stops.map((_, i) => ({
			x: edge + ((W - edge) * i) / stops.length,
			y: H / 2 + shaky(i + 2) * 7
		}))
	);
	const path = (points: { x: number; y: number }[]) =>
		points.reduce((d, p, i) => {
			const q = points[i - 1];
			if (!q) return `M${p.x} ${p.y}`;
			const mid = (q.x + p.x) / 2;
			return `${d}C${mid} ${q.y} ${mid} ${p.y} ${p.x} ${p.y}`;
		}, '');
	const all = $derived([...at, { x: W - 4, y: H / 2 }]);
	const walked = $derived(plan ? [] : here < 0 ? all : all.slice(0, here + 1));
	const r = $derived(Math.min(plan ? 16 : 8, (W * 0.36) / stops.length));
</script>

<div bind:clientWidth={width} class="relative">
	<svg
		viewBox="0 0 {W} {H}"
		class="h-auto w-full overflow-visible"
		fill="none"
		stroke-linecap="round"
		aria-hidden="true"
	>
		<path
			d={path(all)}
			class="stroke-muted-foreground/60 dark:stroke-muted-foreground/90"
			stroke-width="1.5"
			stroke-dasharray="7 6 10 6"
		/>
		{#if walked.length > 1}<path
				d={path(walked)}
				pathLength="1"
				class="walked stroke-foreground"
				stroke-width="2.75"
			/>{/if}
		{#each at as p, i (i)}
			<g transform="translate({p.x} {p.y})">
				<circle {r} class="fill-background" />
				<path
					d={ring(i * 7 + 3, r)}
					class={i === here
						? 'fill-primary/20 stroke-primary'
						: stops[i].done
							? 'fill-foreground stroke-foreground'
							: 'stroke-muted-foreground/70 dark:stroke-muted-foreground'}
					stroke-width={i === here ? 2.25 : 1.4}
				/>
				{#if i === here}<circle {r} class="call stroke-primary" stroke-width="1.5" />{/if}
			</g>
		{/each}
	</svg>
	{#if plan}
		{#each at as p, i (i)}
			{@const icon = stops[i].icon}
			{#if isRoadIcon(icon)}
				<span
					class="absolute -translate-1/2 text-muted-foreground"
					style="left:{p.x}px;top:{p.y}px"
				>
					<RoadIcon name={icon} class="size-4" />
				</span>
			{/if}
		{/each}
	{/if}
</div>

<style>
	/* pointed at in a list: the way so far is drawn again, up to where you are */
	.call {
		opacity: 0;
	}
	:global(.group:hover) .walked {
		stroke-dasharray: 1;
		animation: draw 800ms ease-in-out;
	}
	:global(.group:hover) .call {
		animation: call 900ms 650ms ease-out;
	}
	@keyframes draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	@keyframes call {
		from {
			opacity: 0.9;
		}
		to {
			opacity: 0;
			transform: scale(2.4);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(.group:hover) .walked,
		:global(.group:hover) .call {
			animation: none;
		}
	}
</style>
