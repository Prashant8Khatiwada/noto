<script lang="ts">
	// Counts how long this is read, while it's in sight and someone is there. When nothing moves for
	// longer than what's on the screen takes, it stops, and then asks. See #lib/reading-clock.ts
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { BLIND, patienceFor, ReadingClock } from '#lib/reading-clock.js';
	import { addTime, marks } from './marks.svelte.js';

	type Props = {
		doc: string;
		title: string;
		/** a page of another site: what's done in it can't be noticed, so it asks less often */
		framed?: boolean;
		/** how many seconds what's on the screen takes them; null when it can't be told */
		onScreen?: () => number | null;
		/** so far, in seconds, to be shown elsewhere */
		read?: number;
	};
	let { doc, title, framed = false, onScreen, read = $bindable(0) }: Props = $props();

	let asking = $state(false);
	let running = $state(0);
	$effect(() => {
		// not before what was read earlier is known: it would look as if it began anew
		read = marks.loaded ? marks.seconds + running : 0;
	});

	// made once: this is keyed by what is read
	// svelte-ignore state_referenced_locally
	const clock = new ReadingClock(framed ? BLIND : undefined);
	const sync = () => {
		asking = clock.asking;
		running = clock.running;
	};
	// kept: when this is taken away the reader is on something else already
	// svelte-ignore state_referenced_locally
	const mine = { doc, title };
	function save() {
		const seconds = clock.take();
		if (seconds) addTime(mine.doc, mine.title, seconds);
		sync();
	}
	onMount(() => {
		let last = performance.now();
		let ticks = 0;
		/** beside another window that has the focus, until they do something here again */
		let beside = false;
		let focused = document.hasFocus();
		const beat = setInterval(() => {
			const now = performance.now();
			const gone = (now - last) / 1000;
			last = now;
			if (document.hidden) return;
			const has = document.hasFocus();
			if (has !== focused) {
				focused = has;
				beside = !has;
				if (beside) clock.leave();
			}
			// or the computer slept
			if (gone > 10) clock.leave();
			else if (!beside) {
				const screen = framed ? null : onScreen?.();
				if (screen && !clock.asking) clock.patience = patienceFor(screen);
				clock.pass(gone);
			}
			sync();
			if (++ticks % 30 === 0) save();
		}, 1000);
		const sign = (e: Event) => {
			// pointing at the question isn't an answer yet
			if ((clock.asking || beside) && e.type === 'pointermove') return;
			if (e.target instanceof Element && e.target.closest('[data-still]')) return;
			beside = false;
			clock.sign();
			sync();
		};
		const seen = () => {
			if (document.hidden) {
				clock.leave();
				save();
			}
			last = performance.now();
			sync();
		};
		const signs = ['scroll', 'pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove'];
		for (const s of signs) window.addEventListener(s, sign, { capture: true, passive: true });
		document.addEventListener('visibilitychange', seen);
		const close = () => {
			clock.leave();
			save();
		};
		window.addEventListener('pagehide', close);
		return () => {
			clearInterval(beat);
			for (const s of signs) window.removeEventListener(s, sign, { capture: true });
			document.removeEventListener('visibilitychange', seen);
			window.removeEventListener('pagehide', close);
			close();
		};
	});
</script>

{#if asking}
	<div
		data-still
		role="status"
		class="absolute inset-x-0 bottom-6 z-30 mx-auto flex w-fit max-w-[calc(100%-2rem)] animate-in items-center gap-4 rounded-xl border bg-popover py-2.5 pr-2.5 pl-5 text-popover-foreground shadow-lg fade-in slide-in-from-bottom-2"
	>
		<span class="text-[15px] leading-6">
			<span class="font-medium">Still reading?</span>
			<span class="text-muted-foreground max-sm:hidden">The time stands still until then.</span>
		</span>
		<Button
			onclick={() => {
				clock.sign();
				sync();
			}}
		>
			Yes, go on
		</Button>
	</div>
{/if}
