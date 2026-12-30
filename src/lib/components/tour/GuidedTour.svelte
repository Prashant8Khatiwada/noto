<script lang="ts">
	// Shows people around the app itself, one small tour for each part: it opens the page,
	// lights up what it's about and says what that's for. The first starts by itself once,
	// for a new account; /tour lists them all.
	import { tick, untrack } from 'svelte';
	import { afterNavigate, goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import X from '@lucide/svelte/icons/x';
	import { reader } from '#lib/components/reader/reader.svelte.js';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { ring } from '#lib/roadmap.js';
	import { TOURS } from '#lib/tour-steps.js';
	import { cn } from '#lib/utils.js';
	import TourList from './TourList.svelte';
	import { guided, rememberTour, startTour, tourSeen } from './guided.svelte.js';

	const steps = $derived(TOURS.find((t) => t.id === guided.tour)?.steps ?? []);
	const step = $derived(steps[guided.at]);
	const last = $derived(guided.at === steps.length - 1);
	const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

	afterNavigate(() => {
		if (guided.tour || guided.picking) return;
		const asked = page.url.searchParams.get('tour');
		const isNew = page.route.id === '/(app)/today' && page.data.isNew === true;
		if (asked === null && !(isNew && !tourSeen())) return;
		if (asked !== null) {
			const url = new URL(page.url.href);
			url.searchParams.delete('tour');
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- this same page
			void replaceState(url, page.state);
		}
		startTour(asked ?? 'start');
	});

	function end(all = false) {
		rememberTour(all ? guided.tour : '');
		guided.tour = guided.typing = '';
		ui.notes = false;
	}
	/** Seen to the end: on to another one. */
	function more() {
		end(true);
		startTour();
	}
	const move = (by: number) => {
		if (by > 0 && last) return end(true);
		guided.at = Math.max(0, guided.at + by);
	};

	// ---- where the light falls
	type Box = { left: number; top: number; width: number; height: number };
	let light = $state<Box | null>(null);
	let card = $state<HTMLElement>();
	let next = $state<HTMLElement | null>(null);
	let ready = $state(false);
	let width = $state(0);
	let height = $state(0);
	let cardHeight = $state(0);

	const seen = (el: Element) => {
		const r = el.getBoundingClientRect();
		return r.width > 0 && r.height > 0;
	};
	function target(find: string[]): Element | null {
		for (const f of find) {
			const el = [...document.querySelectorAll(f)].find(seen);
			if (el) return el;
		}
		return null;
	}

	const here = () => page.url.pathname + page.url.search;
	let on = ''; // the step's page that is open; its address may have changed on the way
	$effect(() => {
		const s = step;
		if (!s) {
			on = '';
			return;
		}
		let live = true;
		let frame = 0;
		const timers: ReturnType<typeof setTimeout>[] = [];
		const wait = (ms: number) => new Promise<void>((r) => timers.push(setTimeout(r, ms)));

		async function show() {
			ui.palette = ui.shortcuts = false;
			ui.notes = !!s.notes;
			reader.open = false;
			if (on !== s.path && here() !== s.path) {
				ready = false;
				const from = here();
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- a page of the app
				await goto(s.path);
				if (!live) return;
				// something unsaved kept them where they were
				if (here() === from) return end();
			}
			on = s.path;
			await tick();
			const el = target(s.find);
			const small = innerWidth < 768;
			if (el && !el.closest('header, aside'))
				el.scrollIntoView({ block: small ? 'start' : 'nearest' });
			if (el && small && !el.closest('header')) scrollBy({ top: -80 });
			// it moves when a picture loads or the window changes: look again each frame
			const follow = () => {
				if (!live) return;
				const r = el?.isConnected ? el.getBoundingClientRect() : null;
				const b = r && {
					left: Math.max(4, r.left - 8),
					top: Math.max(4, r.top - 8),
					width: Math.min(innerWidth - 8, r.width + 16),
					height: Math.min(innerHeight * 0.6, r.height + 16)
				};
				if (JSON.stringify(b) !== JSON.stringify(light)) light = b;
				frame = requestAnimationFrame(follow);
			};
			follow();
			ready = true;
			await tick();
			next?.focus({ preventScroll: true });
			if (s.types) void write(s.types);
		}
		async function write(lines: string[]) {
			await wait(500);
			for (let i = 0; live; i = (i + 1) % lines.length) {
				if (still()) {
					guided.typing = lines[i];
					return;
				}
				for (let n = 1; n <= lines[i].length && live; n++) {
					guided.typing = lines[i].slice(0, n);
					await wait(38);
				}
				await wait(2200);
			}
		}
		untrack(() => void show());
		return () => {
			live = false;
			cancelAnimationFrame(frame);
			timers.forEach(clearTimeout);
			guided.typing = '';
		};
	});

	// the card goes beside the light, else under it, else above it
	const CARD = 368;
	const place = $derived.by(() => {
		if (width < 768) return 'inset-x-3 bottom-3';
		if (!light) return 'top-1/2 left-1/2 w-92 -translate-1/2';
		return 'w-92';
	});
	const spot = $derived.by(() => {
		if (width < 768 || !light) return '';
		const right = light.left + light.width + 20;
		const under = light.top + light.height + 20;
		const inside = (v: number, most: number) => Math.max(12, Math.min(v, most));
		const across = inside(light.left, width - CARD - 12);
		const down = inside(light.top, height - cardHeight - 12);
		if (right + CARD + 12 <= width) return `left:${right}px;top:${down}px`;
		if (under + cardHeight + 12 <= height) return `left:${across}px;top:${under}px`;
		return `left:${across}px;top:${inside(light.top - cardHeight - 20, height - cardHeight - 12)}px`;
	});

	function onkeydown(e: KeyboardEvent) {
		if (!step || e.isComposing) return;
		// browser and system shortcuts go on working; nothing else reaches the page
		if ((e.metaKey || e.ctrlKey) && !['k', 'j', 'Enter'].includes(e.key)) return;
		e.stopPropagation();
		if (e.key === 'Tab') {
			const all = [...(card?.querySelectorAll<HTMLElement>('button') ?? [])];
			const at = all.indexOf(document.activeElement as HTMLElement);
			e.preventDefault();
			all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
			return;
		}
		const on = document.activeElement;
		if (
			(e.key === 'Enter' || e.key === ' ') &&
			on instanceof HTMLButtonElement &&
			card?.contains(on)
		)
			return; // presses that button
		e.preventDefault();
		if (e.key === 'Escape') end();
		else if (!ready) return;
		else if (e.key === 'ArrowRight' || e.key === 'Enter') move(1);
		else if (e.key === 'ArrowLeft') move(-1);
	}
</script>

<svelte:window onkeydowncapture={onkeydown} bind:innerWidth={width} bind:innerHeight={height} />

{#if step}
	<!-- keeps clicks off the page while it's being shown -->
	<div class={cn('fixed inset-0 z-60', !light && 'bg-black/50')} aria-hidden="true">
		{#if light}
			<div
				class="tour-light absolute rounded-xl ring-2 ring-primary"
				style:left="{light.left}px"
				style:top="{light.top}px"
				style:width="{light.width}px"
				style:height="{light.height}px"
			></div>
		{/if}
	</div>
	<div
		bind:this={card}
		bind:offsetHeight={cardHeight}
		role="dialog"
		aria-modal="true"
		aria-labelledby="tour-title"
		aria-describedby="tour-text"
		data-state="open"
		data-guided-tour
		class={cn(
			'fixed z-61 overflow-hidden rounded-2xl bg-popover text-popover-foreground shadow-2xl ring-1 ring-foreground/10 transition-opacity',
			!ready && 'pointer-events-none opacity-0',
			place
		)}
		style={spot}
	>
		{#if step.picture}
			{#each ['', '-dark'] as theme (theme)}
				<img
					src="/tour/{step.picture.name}{theme}.webp"
					alt={step.picture.alt}
					width="1200"
					height="750"
					class={cn(
						'h-auto w-full border-b max-md:max-h-40 max-md:object-cover max-md:object-top',
						theme ? 'hidden dark:block' : 'dark:hidden'
					)}
				/>
			{/each}
		{/if}
		<div class="p-5">
			<div class="flex items-start gap-3">
				<h2 id="tour-title" class="flex-1 text-lg leading-6 font-semibold text-balance">
					{step.title}
				</h2>
				<Button
					variant="ghost"
					size="icon-sm"
					class="-mt-1 -mr-1 text-muted-foreground"
					aria-label="End the tour"
					title="End the tour (Esc)"
					onclick={() => end()}
				>
					<X />
				</Button>
			</div>
			<p id="tour-text" class="mt-2 text-[15px] leading-6 text-muted-foreground" aria-live="polite">
				{step.text}
			</p>
			<div class="mt-5 flex items-center gap-2">
				<!-- a road of its own: walked in ink, ahead in pencil -->
				<svg
					viewBox="0 0 {steps.length * 13} 14"
					preserveAspectRatio="xMinYMid"
					class="h-3.5 flex-1"
					fill="none"
					aria-hidden="true"
				>
					<path
						d="M4 7H{steps.length * 13 - 6}"
						class="stroke-muted-foreground/50"
						stroke-dasharray="3 3"
					/>
					<path d="M4 7H{4 + guided.at * 13}" class="stroke-foreground" stroke-width="1.5" />
					{#each steps, i}
						<path
							d={ring(i * 7 + 3, i === guided.at ? 4.5 : 2.75)}
							transform="translate({4.5 + i * 13} 7)"
							class={cn(
								'fill-popover',
								i === guided.at
									? 'stroke-primary'
									: i < guided.at
										? 'fill-foreground stroke-foreground'
										: 'stroke-muted-foreground'
							)}
							stroke-width={i === guided.at ? 2 : 1}
						/>
					{/each}
				</svg>
				<span class="sr-only" data-tour-step>{guided.at + 1} of {steps.length}</span>
				{#if last}
					<Button variant="ghost" size="sm" onclick={more}>More tours</Button>
				{:else if guided.at > 0}
					<Button variant="ghost" size="sm" onclick={() => move(-1)}>Back</Button>
				{/if}
				<Button size="sm" bind:ref={next} onclick={() => move(1)}>
					{#if last}Done{:else}Next <ArrowRight />{/if}
				</Button>
			</div>
		</div>
	</div>
{/if}

<TourList />
