<script lang="ts">
	// What a page says when there's nothing to show: nothing made yet, nothing found, no such
	// page, or something broke. Always the same: a small drawing, a line, what to do now.
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	type Props = {
		/** empty: nothing here yet. none: nothing fits the search. lost: no such page. broken: an error */
		kind?: 'empty' | 'none' | 'lost' | 'broken';
		title: string;
		description?: string;
		/** page: the message is all there is. sm: one muted line, for side columns */
		size?: 'default' | 'page' | 'sm';
		/** what to do now: one Button, and at most one quieter one */
		children?: Snippet;
	};
	let { kind = 'empty', title, description, size = 'default', children }: Props = $props();
</script>

{#if size === 'sm'}
	<p class="text-sm text-muted-foreground">{title}</p>
{:else}
	<div
		data-message={kind}
		class={cn(
			'mx-auto flex max-w-md flex-col items-center px-4 text-center',
			size === 'page' ? 'py-20' : 'py-12'
		)}
	>
		<svg
			viewBox="0 0 220 96"
			class="h-24 w-auto"
			fill="none"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			{#if kind === 'empty'}
				<!-- a road that only its beginning is drawn of -->
				<path
					d="M10 78C38 82 46 60 72 62C82 63 88 67 94 69"
					class="stroke-foreground"
					stroke-width="3"
				/>
				<path
					d="M104 71C128 76 138 52 160 50C172 49 178 52 188 50"
					class="stroke-muted-foreground/60"
					stroke-width="2.5"
					stroke-dasharray="7 8"
				/>
				<path d="M190 50C189.400 38 190.600 28 190 14" class="stroke-foreground" stroke-width="3" />
				<path
					d="M190 15C197 11.500 203 19 213 14.500C210.500 20 211 24 213.500 29C204 32.500 198 25.500 190.300 30Z"
					class="fill-road stroke-foreground"
					stroke-width="2.200"
				/>
				<!-- the pen that's still in hand -->
				<g class="stroke-foreground" stroke-width="2.200">
					<path d="M96 67L100 54L121 29.500L129.500 36.500L108.500 61.500Z" class="fill-card" />
					<path d="M100 54L108.500 61.500M116 35.500L124.500 42.500" />
				</g>
			{:else if kind === 'none'}
				<!-- looked along the whole road, and it isn't there -->
				<path
					d="M10 72C40 80 58 54 90 60C126 67 150 80 210 62"
					class="stroke-muted-foreground/60"
					stroke-width="2.5"
					stroke-dasharray="7 8"
				/>
				<path
					d="M111 15.500C126 14 137 24 136.500 38C136 52 125 61.500 111.500 61C97.500 60.500 87.500 50.500 88 37C88.500 24.500 98 16.500 113 16"
					class="fill-card stroke-foreground"
					stroke-width="3"
				/>
				<path
					d="M129.500 56C136 63 142 69.500 149 77.500"
					class="stroke-foreground"
					stroke-width="5"
				/>
				<path
					d="M98 40C106 44 117 33 127 38"
					class="stroke-muted-foreground"
					stroke-width="2.200"
					stroke-dasharray="4 5"
				/>
			{:else if kind === 'lost'}
				<!-- a fork, and a signpost that doesn't know either -->
				<path d="M110 92C110.500 82 109 76 110 70" class="stroke-foreground" stroke-width="3" />
				<path
					d="M108 68C98 58 60 74 12 56M112 68C124 56 160 76 208 54"
					class="stroke-muted-foreground/60"
					stroke-width="2.5"
					stroke-dasharray="7 8"
				/>
				<path d="M110.500 66C110 48 111 26 110.300 6" class="stroke-foreground" stroke-width="3" />
				<path
					d="M112 12.500C126 11 140 13.500 153 12L163.500 21L153.500 30.500C139 29.500 125 31.500 111.500 30Z"
					class="fill-road stroke-foreground"
					stroke-width="2.400"
				/>
				<path
					d="M109 35.500C97 34.500 84 36.500 72 35L61.500 43.500L71.500 53C84 52 97 53.500 109.500 52.500Z"
					class="fill-card stroke-foreground"
					stroke-width="2.400"
				/>
				<path
					d="M129 18.500C130 15.500 136 16 135.500 19.500C135 22 132 21.800 132 24M132 27.200V27.300"
					class="stroke-[#101a2e]"
					stroke-width="2.2"
				/>
				<path
					d="M87 41.500C88 38.500 94 39 93.500 42.500C93 45 90 44.800 90 47M90 50.200V50.300"
					class="stroke-foreground"
					stroke-width="2.2"
				/>
			{:else}
				<!-- the road has a gap in it -->
				<path
					d="M10 58C34 62 54 50 82 55L90 49M132 63L138 55C160 58 184 46 210 52"
					class="stroke-foreground"
					stroke-width="3"
				/>
				<path
					d="M82 55C84 62 88 64 90 72M138 55C136 62 131 65 131 73"
					class="stroke-muted-foreground"
					stroke-width="2.200"
				/>
				<path
					d="M99 40L104.500 20.500M111 37V15M123 40L118 21"
					class="stroke-muted-foreground"
					stroke-width="2.200"
				/>
				<path
					d="M104 66C108 63 112 65 115 62.500C119 66 118 72 113 74C108 75 102 72 104 66Z"
					class="fill-road stroke-foreground"
					stroke-width="2.200"
				/>
			{/if}
		</svg>
		<svelte:element
			this={size === 'page' ? 'h1' : 'h2'}
			class="mt-6 font-hand text-2xl leading-8 font-bold text-balance"
		>
			{title}
		</svelte:element>
		{#if description}
			<p class="mt-1.5 text-[15px] leading-7 text-pretty text-muted-foreground">{description}</p>
		{/if}
		{#if children}
			<div class="mt-6 flex flex-wrap justify-center gap-2">{@render children()}</div>
		{/if}
	</div>
{/if}
