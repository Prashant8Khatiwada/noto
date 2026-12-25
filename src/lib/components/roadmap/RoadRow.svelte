<script lang="ts">
	// One roadmap in a list: its name, what comes next, the whole road on one line. The row
	// itself opens it; beside it is what else can be done with one's own.
	import Check from '@lucide/svelte/icons/check';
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
		/** one's own: where it's published from, and whether it is */
		publish?: { href: string; done: boolean };
		/** where it's drawn, if it's one's own */
		edit?: string;
	};
	let { href, title, hint, meta, stops, publish, edit }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<li
	class={cn(
		'group relative grid items-center gap-x-12 gap-y-4 py-7',
		publish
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
	{#if publish}
		<div class="relative z-1 flex items-center gap-1 md:w-36 md:justify-end">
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
				variant={publish.done ? 'ghost' : 'outline'}
				href={publish.href}
				aria-label={publish.done ? `Published: ${title}` : `Publish ${title}`}
				title={publish.done ? 'See or change what’s public' : undefined}
				class={cn(publish.done && 'text-muted-foreground')}
			>
				{#if publish.done}<Check class="text-success" /> Published{:else}Publish{/if}
			</Button>
		</div>
	{/if}
</li>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
