<script lang="ts">
	import { COLOURS, MARK, ON_TILE } from '#lib/brand.js';
	import { cn } from '#lib/utils.js';

	let { size = 'md', class: className = '' }: { size?: 'sm' | 'md' | 'lg'; class?: string } =
		$props();

	const sizes = { sm: 'size-6', md: 'size-7', lg: 'size-12' } as const;
</script>

<svg viewBox="0 0 64 64" aria-hidden="true" class={cn('shrink-0', sizes[size], className)}>
	<rect width="64" height="64" rx="15" fill={COLOURS.road} />
	<g transform={ON_TILE}>
		<path d={MARK.flag} fill="#fff" />
		<path d={MARK.ink} fill={COLOURS.ink} />
	</g>
</svg>
