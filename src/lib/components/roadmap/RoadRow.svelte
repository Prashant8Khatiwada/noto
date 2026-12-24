<script lang="ts">
	// One roadmap in a list: its name, what comes next, the whole road on one line, and
	// what you can do with it. The row itself opens it too.
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Stop } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import RoadLine from './RoadLine.svelte';

	type Props = {
		href: string;
		title: string;
		hint: string;
		meta: string;
		stops: Stop[];
		/** what opening it is called here: "Continue". Without it there are no buttons. */
		action?: string;
		/** where it's drawn, if it's one's own */
		edit?: string;
	};
	let { href, title, hint, meta, stops, action, edit }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<li
	class={cn(
		'group relative grid items-center gap-x-12 gap-y-4 py-7',
		action
			? 'md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]'
			: 'md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'
	)}
>
	<div class="min-w-0">
		<a
			{href}
			class="block rounded-sm text-lg leading-7 font-semibold text-pretty transition-colors outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
		>
			{title}
		</a>
		<p class="mt-1 truncate text-muted-foreground">{hint}</p>
		<p class="mt-1 text-sm text-muted-foreground">{meta}</p>
	</div>
	<RoadLine {stops} />
	{#if action}
		<div class="relative z-1 flex items-center gap-1 md:w-40 md:justify-end">
			{#if edit}
				<Button
					variant="ghost"
					size="icon"
					href={edit}
					class="text-muted-foreground max-md:order-last"
					aria-label="Edit {title}"
					title="Edit"
				>
					<Pencil />
				</Button>
			{/if}
			<Button
				variant="outline"
				{href}
				aria-label="{action}: {title}"
				class="group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"
			>
				{action}
				<ArrowRight
					class="transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
				/>
			</Button>
		</div>
	{/if}
</li>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
