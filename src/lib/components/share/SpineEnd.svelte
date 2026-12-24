<script lang="ts">
	// Where the road down a page ends: the flag, and the name of what you get to.
	let { goal, arrived = false }: { goal: string; arrived?: boolean } = $props();
</script>

<div class="relative min-h-14 pt-2.5 pl-16 sm:pl-20">
	<svg
		viewBox="0 0 44 50"
		class="absolute top-0 left-3 h-13 w-11 text-foreground"
		fill="none"
		stroke="currentColor"
		stroke-width="2.25"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="M10.5 47C10 33 9.6 18 10.4 4" />
		<path
			d="M10.6 5.5C17 2.5 22 9 28 7.4C32 6.4 35 5.6 38.5 6.6C36 10.5 34.6 13 34.8 15.4C35 18.4 37 20.6 38.8 23.4C33 24.6 29 22.6 24 24.2C19 25.8 15 23.4 10.3 25"
			fill={arrived ? 'currentColor' : 'none'}
			fill-opacity="0.25"
		/>
		<path d="M4 47.4C8 45.8 13 48.4 18 46.6" />
	</svg>
	<p class="font-hand text-2xl leading-8 text-balance">{goal}</p>
	{#if arrived}<p class="text-sm text-success">You got there</p>{/if}
</div>
