<script lang="ts">
	// The app's own signs, one for each place in the menu: the same line everywhere, and one part
	// of each filled a little. Whatever stands for that place elsewhere uses the same one.
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';
	import type { IconProps } from './types.js';

	let { class: className, children, ...rest }: IconProps & { children: Snippet } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	width="24"
	height="24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.75"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	{...rest}
	class={cn('shrink-0 [&_.tint]:fill-current [&_.tint]:[fill-opacity:0.2]', className)}
>
	{@render children()}
</svg>
