<script lang="ts">
	// One roadmap in a list: its name, what comes next, and the whole road on one line.
	import type { Stop } from '#lib/roadmap.js';
	import RoadLine from './RoadLine.svelte';

	// `plan`: nobody's on the way yet
	type Props = {
		href: string;
		title: string;
		hint: string;
		meta: string;
		stops: Stop[];
		plan?: boolean;
	};
	let { href, title, hint, meta, stops, plan = false }: Props = $props();
</script>

<li>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
	<a
		{href}
		class="group grid items-center gap-x-16 gap-y-4 rounded-lg py-7 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
	>
		<span class="min-w-0">
			<span
				class="block text-lg leading-7 font-semibold text-pretty transition-colors group-hover:text-primary"
			>
				{title}
			</span>
			<span class="mt-1 block truncate text-muted-foreground">{hint}</span>
			<span class="mt-1 block text-sm text-muted-foreground">{meta}</span>
		</span>
		<RoadLine {stops} {plan} />
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</li>
