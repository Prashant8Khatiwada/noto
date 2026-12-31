<script lang="ts">
	// The contents of a long text, made from its headings. The main ones are always there; what's
	// under them shows for the part being read, so that a hundred headings stay a short list.
	import type { Heading } from '#lib/docs.js';
	import { cn } from '#lib/utils.js';

	type Props = { contents: Heading[]; here: number; go: (at: number) => void; class?: string };
	let { contents, here, go, class: className }: Props = $props();

	/** Few enough to show them all. */
	const FEW = 14;
	const levels = $derived([...new Set(contents.map((c) => c.level))].sort());
	/** the first level with more than one: a single heading above all others divides nothing */
	const main = $derived(
		levels.find((l) => contents.filter((c) => c.level === l).length > 1) ?? levels[0]
	);
	/** the main heading each one is under */
	const under = $derived.by(() => {
		let last = -1;
		return new Map(contents.map((c) => [c.at, c.level <= main ? (last = c.at) : last]));
	});
	const shown = $derived(
		contents.length <= FEW
			? contents
			: contents.filter((c) => c.level <= main || under.get(c.at) === under.get(here))
	);

	let list = $state<HTMLElement>();
	// the one being read stays in sight; only this list is moved, never the page
	$effect(() => {
		void shown;
		const el = list?.querySelector<HTMLElement>(`[data-at="${here}"]`);
		if (!list || !el) return;
		const box = list.getBoundingClientRect();
		const at = el.getBoundingClientRect();
		if (at.top < box.top + 40 || at.bottom > box.bottom - 40)
			list.scrollTop += at.top - box.top - box.height / 3;
	});
</script>

<nav bind:this={list} class={cn('overflow-y-auto text-sm', className)} aria-label="Contents">
	<p class="mb-3 text-[13px] text-muted-foreground">Contents</p>
	<ul class="border-l">
		{#each shown as c (c.at)}
			<li>
				<button
					type="button"
					data-at={c.at}
					aria-current={here === c.at ? 'location' : undefined}
					style:padding-left="{1 +
						Math.max(0, levels.indexOf(c.level) - levels.indexOf(main)) * 0.875}rem"
					class={cn(
						'-ml-px block w-full rounded-r-md border-l-2 border-transparent py-1.5 pr-2 text-left leading-5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
						here === c.at
							? 'border-primary font-medium text-primary'
							: c.level <= main
								? 'text-foreground/80 hover:text-foreground'
								: 'text-muted-foreground hover:text-foreground'
					)}
					onclick={() => go(c.at)}
				>
					{c.title}
				</button>
			</li>
		{/each}
	</ul>
</nav>
