<script lang="ts">
	// Counts how long this is read once "Start reading" was pressed, while it's in front and
	// someone is there. When nothing moves for longer than what's on the screen takes, it pauses:
	// the text goes dark until they do something. Back after longer, they can say how much of it
	// they read. See #lib/reading-clock.ts
	import { onMount, untrack } from 'svelte';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import { Button } from '#lib/components/ui/button/index.js';
	import { BLIND, patienceFor, ReadingClock, spent, type Missed } from '#lib/reading-clock.js';
	import { addTime, marks } from './marks.svelte.js';

	type Props = {
		doc: string;
		title: string;
		/** a page of another site: what's done in it can't be noticed, so it pauses later */
		framed?: boolean;
		/** how many seconds what's on the screen takes them; null when it can't be told */
		onScreen?: () => number | null;
		/** so far, in seconds, to be shown elsewhere */
		read?: number;
		/** "Start reading" was pressed: before that it's only looked at, and nothing is counted */
		started: boolean;
		/** they are asked whether they finished */
		finishing?: boolean;
		/** it asks something, where the button to start is */
		asking?: boolean;
		start: () => void;
		/** stopped by hand */
		held?: boolean;
		/** nothing is counted now: they're quiet, or somewhere else */
		still?: boolean;
		/** seconds they said they read: nothing to learn their pace from */
		claimed?: number;
	};
	let {
		doc,
		title,
		framed = false,
		onScreen,
		started,
		finishing = false,
		start,
		asking = $bindable(false),
		read = $bindable(0),
		held = $bindable(false),
		still = $bindable(false),
		claimed = $bindable(0)
	}: Props = $props();

	let running = $state(0);
	let missed = $state.raw<Missed | null>(null);
	$effect(() => {
		// not before what was read earlier is known: it would look as if it began anew
		read = marks.loaded ? marks.seconds + running : 0;
	});

	// made once: this is keyed by what is read
	// svelte-ignore state_referenced_locally
	const clock = new ReadingClock(framed ? BLIND : undefined);
	let on = false;
	/** so many seconds were read without it, it seems: they can still be counted */
	let forgot = $state(0);
	$effect(() => {
		asking = forgot > 0;
	});
	let refused = false;
	let keep = false;
	const FORGOT = 120;
	const sync = () => {
		still = on && clock.still && !held;
		running = on ? clock.running : 0;
		missed = on ? clock.missed : null;
		forgot = !on && !refused && clock.running >= FORGOT ? clock.running : 0;
	};
	// kept: when this is taken away the reader is on something else already
	// svelte-ignore state_referenced_locally
	const mine = { doc, title };
	function save() {
		const seconds = on ? clock.take() : 0;
		if (seconds) addTime(mine.doc, mine.title, seconds);
		sync();
	}
	$effect(() => {
		if (started === on) return;
		untrack(() => {
			if (started) {
				if (!keep) clock.drop();
				on = true;
			} else {
				clock.close();
				save();
				on = held = false;
				refused = true;
				clock.drop();
			}
			keep = false;
			save();
		});
	});
	$effect(() => {
		if (held === clock.held) return;
		if (held) clock.hold();
		else clock.goOn();
		untrack(save);
	});
	// not answered is an answer too
	$effect(() => {
		if (!missed) return;
		const gone = setTimeout(() => claim(0), 20_000);
		return () => clearTimeout(gone);
	});
	function claim(part: number) {
		claimed += clock.claim(part);
		save();
	}

	export function goOn() {
		clock.sign();
		sync();
	}

	onMount(() => {
		held = false;
		claimed = 0;
		let last = performance.now();
		let ticks = 0;
		let focused = document.hasFocus();
		const beat = setInterval(() => {
			const now = performance.now();
			const gone = (now - last) / 1000;
			last = now;
			const has = document.hasFocus();
			if (has !== focused) {
				focused = has;
				// another window is in front; the text may still be in sight beside it
				if (!has) clock.leave();
				else if (!document.hidden) back();
			}
			// the computer slept
			if (gone > 10 && !document.hidden) {
				clock.leave();
				clock.pass(gone);
				clock.sign();
			} else {
				const screen = framed ? null : onScreen?.();
				if (screen && !clock.still) clock.patience = patienceFor(screen);
				clock.pass(gone);
			}
			sync();
			if (++ticks % 30 === 0) save();
		}, 1000);
		function back() {
			if (clock.away) clock.sign();
		}
		let mouse = '';
		const sign = (e: Event) => {
			if (e instanceof PointerEvent && e.type === 'pointermove') {
				// told anew when something appears under it, it hasn't moved
				const at = `${e.screenX} ${e.screenY}`;
				if (at === mouse) return;
				mouse = at;
				// on its way to the window in front
				if (clock.away) return;
			}
			// the key only wakes it: P would stop it again
			if (still && e instanceof KeyboardEvent && e.key !== 'Escape') e.stopImmediatePropagation();
			if (e.target instanceof Element && e.target.closest('[data-pause], [data-clock]')) return;
			clock.sign();
			sync();
		};
		const seen = () => {
			// hidden, the beat may stand still: what went by is added when they're back
			const now = performance.now();
			clock.pass((now - last) / 1000);
			last = now;
			if (document.hidden) {
				clock.leave();
				save();
			} else back();
			sync();
		};
		const signs = ['scroll', 'pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove'];
		for (const s of signs) window.addEventListener(s, sign, { capture: true, passive: true });
		document.addEventListener('visibilitychange', seen);
		const close = () => {
			clock.close();
			save();
		};
		window.addEventListener('pagehide', close);
		return () => {
			clearInterval(beat);
			for (const s of signs) window.removeEventListener(s, sign, { capture: true });
			document.removeEventListener('visibilitychange', seen);
			window.removeEventListener('pagehide', close);
			close();
			held = still = false;
		};
	});
	const PARTS = [
		{ part: 1, label: 'All of it' },
		{ part: 0.5, label: 'Half' },
		{ part: 0, label: 'None' }
	];
</script>

{#if (still || held) && !finishing}
	<!-- under the head, whose buttons stay. Quiet, it's gone with whatever they do; stopped by hand,
	only when they say so: nobody should read on without noticing -->
	<div
		data-still
		role="status"
		class="absolute inset-0 z-30 grid animate-in place-items-center rounded-[inherit] bg-black/70 text-white backdrop-blur-xs duration-300 fade-in"
	>
		<div class="grid justify-items-center gap-5">
			<span class="flex items-center gap-3 text-2xl font-semibold tracking-tight">
				<Pause class="size-6" aria-hidden="true" /> Paused
			</span>
			{#if held}
				<Button size="lg" onclick={() => (held = false)} {@attach (b: HTMLElement) => b.focus()}>
					<Play /> Continue reading
				</Button>
			{/if}
		</div>
	</div>
{:else if missed || forgot}
	<div
		data-pause
		role="status"
		class="absolute inset-x-0 bottom-6 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] animate-in flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-popover py-2 pr-2 pl-4 text-sm leading-6 text-popover-foreground shadow-lg fade-in slide-in-from-bottom-2"
	>
		{#if missed}
			<span>
				You were {missed.why} for {spent(missed.all)}.
				<span class="text-muted-foreground">How much of it did you read?</span>
			</span>
			<span class="flex gap-1.5">
				{#each PARTS as p (p.part)}
					<Button variant="outline" size="sm" onclick={() => claim(p.part)}>{p.label}</Button>
				{/each}
			</span>
		{:else if forgot}
			<span>
				Are you reading this?
				<span class="text-muted-foreground">You’re {spent(forgot)} in already.</span>
			</span>
			<span class="flex gap-1.5">
				<Button
					size="sm"
					onclick={() => {
						keep = true;
						start();
					}}
				>
					Start and count it
				</Button>
				<Button
					variant="ghost"
					size="sm"
					onclick={() => {
						refused = true;
						sync();
					}}
				>
					Just looking
				</Button>
			</span>
		{/if}
	</div>
{/if}
