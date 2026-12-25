<script lang="ts">
	// A whole roadmap as a small picture: it winds down like the big one, in pencil, with
	// its icons and the flag. Inside a `group` it's gone over in ink when pointed at.
	import { isRoadIcon } from '#lib/road-icons.js';
	import { ring, shaky, type Stop } from '#lib/roadmap.js';
	import RoadIcon from './RoadIcon.svelte';

	let { stops }: { stops: Stop[] } = $props();

	const W = 320;
	const H = 176;
	/** more than this are too small to see; how many there are is said beside it */
	const MOST = 14;
	const shown = $derived(stops.slice(0, MOST));
	const slots = $derived(shown.length + 1); // the last one is the flag's
	const rows = $derived(slots <= 5 ? 1 : slots <= 10 ? 2 : 3);
	const columns = $derived(Math.ceil(slots / rows));
	const r = $derived(rows === 1 ? 15 : rows === 2 ? 13 : 11);
	const at = $derived(
		Array.from({ length: slots }, (_, i) => {
			const row = Math.floor(i / columns);
			const c = row % 2 ? columns - 1 - (i % columns) : i % columns;
			const gap = rows === 2 ? 72 : 54;
			return {
				x: 34 + ((W - 68) * (c + 0.5)) / columns,
				y: H / 2 + (row - (rows - 1) / 2) * gap + shaky(i + 5) * (rows === 1 ? 14 : 5),
				row
			};
		})
	);
	const flag = $derived(at[at.length - 1]);
	const d = $derived(
		at.reduce(
			(path, p, i) => {
				const q = at[i - 1];
				if (!q) return `${path}S${p.x - 16} ${p.y} ${p.x} ${p.y}`;
				if (q.row !== p.row) {
					// round the bend, on the side where the row ended
					const out = (q.row % 2 ? -1 : 1) * 52;
					return `${path}C${q.x + out} ${q.y} ${p.x + out} ${p.y} ${p.x} ${p.y}`;
				}
				const mid = (q.x + p.x) / 2;
				return `${path}C${mid} ${q.y} ${mid} ${p.y} ${p.x} ${p.y}`;
			},
			`M8 ${at[0].y + 4}`
		)
	);
</script>

<svg
	viewBox="0 0 {W} {H}"
	class="block h-auto w-full"
	fill="none"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path
		{d}
		class="stroke-muted-foreground/60 dark:stroke-muted-foreground/90"
		stroke-width="1.5"
		stroke-dasharray="7 6 10 6"
	/>
	<path {d} pathLength="1" class="ink stroke-foreground" stroke-width="2.5" />
	{#each shown as s, i (s.id)}
		{@const p = at[i]}
		<g transform="translate({p.x} {p.y})">
			<circle {r} class="fill-card" />
			<path
				d={ring(i * 7 + 3, r)}
				class="stroke-muted-foreground/80 ring dark:stroke-muted-foreground"
				stroke-width="1.5"
				style="transition-delay:{Math.round((i / slots) * 800)}ms"
			/>
			{#if isRoadIcon(s.icon)}
				<!-- icons are 24 wide -->
				<g transform="scale({r / 21}) translate(-12 -12)" class="text-foreground/80">
					<RoadIcon name={s.icon} class="size-6" />
				</g>
			{:else}
				<text
					y={r * 0.36}
					text-anchor="middle"
					class="fill-muted-foreground font-hand"
					stroke="none"
					font-size={r * 1.05}
				>
					{i + 1}
				</text>
			{/if}
		</g>
	{/each}
	<g transform="translate({flag.x - 5} {flag.y - 27}) scale(0.62)">
		<circle cx="10" cy="44" r="9" class="fill-card" />
		<g class="flag stroke-foreground" stroke-width="2.8">
			<path
				d="M10.6 5.5C17 2.5 22 9 28 7.4C32 6.4 35 5.6 38.5 6.6C36 10.5 34.6 13 34.8 15.4C35 18.4 37 20.6 38.8 23.4C33 24.6 29 22.6 24 24.2C19 25.8 15 23.4 10.3 25"
				class="fill-road"
			/>
			<path d="M10.5 47C10 33 9.6 18 10.4 4" />
		</g>
	</g>
</svg>

<style>
	.ink {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		opacity: 0;
		transition:
			stroke-dashoffset 900ms ease-in-out,
			opacity 150ms;
	}
	.ring {
		transition: stroke 200ms;
	}
	.flag {
		transform-origin: 10px 47px;
	}
	:global(.group:is(:hover, :focus-within)) {
		& .ink {
			stroke-dashoffset: 0;
			opacity: 1;
		}
		& .ring {
			stroke: var(--foreground);
		}
		& .flag {
			animation: wave 700ms 750ms ease-in-out;
		}
	}
	@keyframes wave {
		30% {
			transform: rotate(9deg);
		}
		65% {
			transform: rotate(-6deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ink,
		.ring {
			transition: none;
		}
		:global(.group:is(:hover, :focus-within)) .flag {
			animation: none;
		}
	}
</style>
