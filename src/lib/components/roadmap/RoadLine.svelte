<script lang="ts">
	// A roadmap at a glance: the same pencil and ink as the big one, on one line.
	import { ring, shaky, type Stop } from '#lib/roadmap.js';

	let { stops }: { stops: Stop[] } = $props();

	const W = 600;
	const H = 44;
	const here = $derived(stops.findIndex((s) => !s.done));
	const at = $derived(
		stops.map((_, i) => ({
			x: 14 + ((W - 28) * (i + 0.5)) / stops.length,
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
	const all = $derived([{ x: 4, y: H / 2 }, ...at, { x: W - 4, y: H / 2 }]);
	const walked = $derived(here < 0 ? all : all.slice(0, here + 1));
	const r = $derived(Math.min(8, 220 / stops.length));
</script>

<svg
	viewBox="0 0 {W} {H}"
	class="h-auto w-full overflow-visible"
	fill="none"
	stroke-linecap="round"
	aria-hidden="true"
>
	<path
		d={path(all)}
		class="stroke-muted-foreground/60"
		stroke-width="1.5"
		stroke-dasharray="7 6 10 6"
	/>
	{#if walked.length > 1}<path
			d={path(walked)}
			class="stroke-foreground"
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
						: 'stroke-muted-foreground/70'}
				stroke-width={i === here ? 2.25 : 1.4}
			/>
		</g>
	{/each}
</svg>
