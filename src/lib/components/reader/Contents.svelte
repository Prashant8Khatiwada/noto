<script lang="ts">
	// The contents of a long text, made from its headings. The list holds still while one reads:
	// only the mark moves along it. Its letters, size and spacing are those chosen for the text.
	// In a long one, what's under a main heading is opened by hand.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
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
	const long = $derived(contents.length > FEW);
	const parents = $derived(
		new Set(contents.filter((c) => c.level > main).map((c) => under.get(c.at)))
	);
	const none = (of: Heading[]): number[] => of.slice(0, 0).map((c) => c.at);
	/** the main headings opened by hand; another text starts closed */
	let opened = $derived(none(contents));
	const shown = $derived(
		long
			? contents.filter((c) => c.level <= main || opened.includes(under.get(c.at) ?? -1))
			: contents
	);
	/** what's marked: the heading being read, or the one it's folded under */
	const marked = $derived(shown.some((c) => c.at === here) ? here : (under.get(here) ?? here));

	function toggle(at: number) {
		opened = opened.includes(at) ? opened.filter((x) => x !== at) : [...opened, at];
	}

	let list = $state<HTMLElement>();
	let width = $state(0);
	let height = $state(0);
	let mark = $state({ top: 0, height: 0 });
	let seen = false;
	// the mark slides to the one being read, which stays in sight; only this list is moved
	$effect(() => {
		void shown;
		void [width, height];
		const el = list?.querySelector<HTMLElement>(`[data-at="${marked}"]`)?.closest('li');
		if (!list || !el) return;
		mark = { top: el.offsetTop, height: el.offsetHeight };
		const box = list.getBoundingClientRect();
		const at = el.getBoundingClientRect();
		if (at.top < box.top + 40 || at.bottom > box.bottom - 40)
			list.scrollTo({
				top: list.scrollTop + at.top - box.top - box.height / 3,
				behavior:
					seen && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'
			});
		seen = true;
	});
</script>

<nav
	bind:this={list}
	class={cn('reading-contents overflow-y-auto', className)}
	aria-label="Contents"
>
	<p class="mb-3 text-[0.93em] text-muted-foreground">Contents</p>
	<ul class="relative border-l" bind:clientWidth={width} bind:clientHeight={height}>
		{#each shown as c (c.at)}
			<li class="flex items-start">
				<button
					type="button"
					data-at={c.at}
					aria-current={marked === c.at ? 'location' : undefined}
					style:padding-left="{1 +
						Math.max(0, levels.indexOf(c.level) - levels.indexOf(main)) * 0.875}rem"
					class={cn(
						'block min-w-0 flex-1 rounded-r-md py-(--contents-gap) pr-2 text-left leading-[1.43] transition-colors duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
						marked === c.at
							? 'text-primary'
							: c.level <= main
								? 'text-foreground/80 hover:text-foreground'
								: 'text-muted-foreground hover:text-foreground'
					)}
					onclick={() => go(c.at)}
				>
					{c.title}
				</button>
				{#if long && parents.has(c.at)}
					{@const open = opened.includes(c.at)}
					<button
						type="button"
						class="mt-0.5 grid size-[2em] shrink-0 place-items-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
						aria-expanded={open}
						aria-label="What’s under {c.title}"
						onclick={() => toggle(c.at)}
					>
						<ChevronRight class={cn('size-[1em] transition-transform', open && 'rotate-90')} />
					</button>
				{/if}
			</li>
		{/each}
		<li
			aria-hidden="true"
			data-mark
			class="pointer-events-none absolute top-0 -left-px w-0.5 rounded-full bg-primary transition-[transform,height] duration-200 ease-out motion-reduce:transition-none"
			style:transform="translateY({mark.top}px)"
			style:height="{mark.height}px"
		></li>
	</ul>
</nav>
