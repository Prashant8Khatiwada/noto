<script lang="ts">
	// The mark on its blue tile, and with `name` the written name: beside it, or
	// under the large one.
	import { COLOURS, MARK, NAME, ON_TILE, TILE, WORD } from '#lib/brand.js';
	import { cn } from '#lib/utils.js';

	type Props = { size?: 'md' | 'lg'; name?: boolean; class?: string };
	let { size = 'md', name = false, class: className = '' }: Props = $props();

	const { x, y, width, height } = WORD.box;
</script>

<span
	class={cn(
		'inline-flex shrink-0 items-center',
		size === 'lg' ? 'flex-col gap-3.5' : 'gap-2.5',
		className
	)}
>
	<svg viewBox="0 0 64 64" aria-hidden="true" class={size === 'lg' ? 'size-16' : 'size-8'}>
		<path d={TILE} fill={COLOURS.pencil} />
		<g transform={ON_TILE}>
			<path d={MARK.flag} fill={COLOURS.road} />
			<path d={MARK.road} fill="#fff" />
			<path
				d={MARK.dashes}
				fill="none"
				stroke={COLOURS.pencil}
				stroke-width={MARK.thick}
				stroke-linecap="round"
			/>
		</g>
	</svg>
	{#if name}
		<svg
			viewBox="{x} {y} {width} {height}"
			role="img"
			aria-label={NAME}
			class={cn('w-auto fill-foreground', size === 'lg' ? 'h-7' : 'h-[1.4rem]')}
		>
			<path d={WORD.path} />
		</svg>
	{/if}
</span>
