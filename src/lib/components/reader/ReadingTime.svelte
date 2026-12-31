<script lang="ts">
	// Counts how long this is read, while it's in sight and someone is there. When nothing moves for
	// a while it stops and asks.
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { ASK_AFTER, ReadingClock, spent } from '#lib/reading-clock.js';
	import { marks } from './marks.svelte.js';

	type Props = {
		doc: string;
		title: string;
		/** a page of another site: what's done in it can't be noticed, so it asks less often */
		framed?: boolean;
		/** "12 min", to be shown elsewhere */
		said?: string;
	};
	let { doc, title, framed = false, said = $bindable('') }: Props = $props();

	let asking = $state(false);
	let running = $state(0);
	$effect(() => {
		said = spent(marks.seconds + running);
	});

	// made once: this is keyed by what is read
	// svelte-ignore state_referenced_locally
	const clock = new ReadingClock(framed ? ASK_AFTER * 3 : ASK_AFTER);
	const sync = () => {
		asking = clock.asking;
		running = clock.running;
	};
	function save() {
		const seconds = clock.take();
		if (!seconds) return;
		marks.seconds += seconds;
		sync();
		// the page may be closing: it has to outlive it
		void fetch(resolve('/(app)/reading/time'), {
			method: 'POST',
			keepalive: true,
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ doc, title, seconds: Math.min(900, seconds) })
		})
			.then(() => marks.saved++)
			.catch(() => {});
	}
	onMount(() => {
		let last = performance.now();
		let ticks = 0;
		const beat = setInterval(() => {
			const now = performance.now();
			const gone = (now - last) / 1000;
			last = now;
			// the computer slept
			if (document.hidden || gone > 10) return;
			clock.pass(gone);
			sync();
			if (++ticks % 30 === 0) save();
		}, 1000);
		const sign = (e: Event) => {
			// pointing at the question isn't an answer yet
			if (clock.asking && e.type === 'pointermove') return;
			if (e.target instanceof Element && e.target.closest('[data-still]')) return;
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
				clock.yes();
				sync();
			}}
		>
			Yes, go on
		</Button>
	</div>
{/if}
