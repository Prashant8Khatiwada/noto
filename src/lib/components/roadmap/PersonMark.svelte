<script lang="ts">
	// Someone on the road: their first letter in a ring drawn by hand, always the same one.
	import { ring } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';

	type Props = { name: string; me?: boolean; class?: string };
	let { name, me = false, class: cls = 'size-7' }: Props = $props();
	const seed = $derived([...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 997, 7));
	const letter = $derived([...new Intl.Segmenter().segment(name)][0]?.segment.toUpperCase() ?? '?');
</script>

<span
	class={cn('relative grid place-items-center', me ? 'text-primary' : 'text-foreground', cls)}
	aria-hidden="true"
>
	<svg viewBox="-20 -20 40 40" class="absolute inset-0 size-full overflow-visible" fill="none">
		<circle r="17" class="fill-background" />
		<path
			d={ring(seed, 16)}
			stroke="currentColor"
			stroke-width="2.25"
			stroke-linecap="round"
			fill="currentColor"
			fill-opacity="0.08"
		/>
	</svg>
	<span class="relative translate-y-px font-hand text-[15px] leading-none">{letter}</span>
</span>
