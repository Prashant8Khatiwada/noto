<script lang="ts">
	// Counts how long this is read once "Start reading" was pressed, while it's in sight and someone is there. When nothing moves for
	// longer than what's on the screen takes, it pauses by itself, and goes on with the next sign of them. Back after longer, they can say how
	// much of it they read. See #lib/reading-clock.ts
	import { onMount, untrack } from 'svelte';
	import Pause from '@lucide/svelte/icons/pause';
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
		start: () => void;
		/** stopped by hand */
		held?: boolean;
		/** seconds they said they read: nothing to learn their pace from */
		claimed?: number;
	};
	let {
		doc,
		title,
		framed = false,
		onScreen,
		started,
		start,
		read = $bindable(0),
		held = $bindable(false),
		claimed = $bindable(0)
	}: Props = $props();

	let paused = $state(false);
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
	let refused = false;
	let keep = false;
	const FORGOT = 120;
	const sync = () => {
		paused = on && clock.paused;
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
	function goOn() {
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
				if (screen && !clock.paused) clock.patience = patienceFor(screen);
				clock.pass(gone);
			}
			sync();
			if (++ticks % 30 === 0) save();
		}, 1000);
		function back() {
			if (clock.away) clock.sign();
		}
		const sign = (e: Event) => {
			// the mouse passing by isn't reading
			if ((clock.paused || clock.away) && e.type === 'pointermove') return;
			if (e.target instanceof Element && e.target.closest('[data-pause]')) return;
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
			held = false;
		};
	});
	const PARTS = [
		{ part: 1, label: 'All of it' },
		{ part: 0.5, label: 'Half' },
		{ part: 0, label: 'None' }
	];
</script>

{#if (paused && !held) || missed || forgot}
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
		{:else}
			<span class="flex items-center gap-2 font-medium">
				<Pause class="size-4 text-muted-foreground" aria-hidden="true" /> Paused
			</span>
			<Button size="sm" onclick={goOn}>Go on</Button>
		{/if}
	</div>
{/if}
