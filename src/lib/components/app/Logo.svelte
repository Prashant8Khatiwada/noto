<script lang="ts">
	import { COLOURS, MARK, ON_TILE, RIM, SMALL_MARK, SMALL_ON_TILE, TILE } from '#lib/brand.js';
	import { cn } from '#lib/utils.js';

	let { size = 'md', class: className = '' }: { size?: 'sm' | 'md' | 'lg'; class?: string } =
		$props();

	const sizes = { sm: 'size-7', md: 'size-8', lg: 'size-16' } as const;
	const big = $derived(size === 'lg');
</script>

<svg viewBox="0 0 64 64" aria-hidden="true" class={cn('shrink-0', sizes[size], className)}>
	<path d={TILE} fill={COLOURS.road} />
	{#if big}<path d={RIM} class="fill-[#101a2e] dark:fill-foreground" />{/if}
	<g transform={big ? ON_TILE : SMALL_ON_TILE}>
		<path d={MARK.flag} fill="#fff" />
		<path d={big ? MARK.ink : SMALL_MARK} fill={COLOURS.ink} />
	</g>
</svg>
