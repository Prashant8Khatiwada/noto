<script lang="ts">
	// One stop of the front page's own road. Its ring is gone over in ink once it has
	// been read past; what it says is there from the start.
	import type { Snippet } from 'svelte';
	import SpineStop from '#lib/components/share/SpineStop.svelte';

	type Props = { number: number; title: string; text: Snippet; picture: Snippet };
	let { number, title, text, picture }: Props = $props();

	let reached = $state(false);
	function read(node: HTMLElement) {
		const seen = new IntersectionObserver(
			([e]) => (reached = e.isIntersecting || e.boundingClientRect.top < 0),
			{ rootMargin: '0px 0px -55% 0px' }
		);
		seen.observe(node);
		return () => seen.disconnect();
	}
</script>

<SpineStop {number} label={title} done={reached}>
	<div
		{@attach read}
		class="grid grid-cols-1 items-start gap-x-16 gap-y-7 pb-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
	>
		<div>
			<h2 class="pt-1 text-2xl leading-9 font-semibold tracking-tight text-balance">{title}</h2>
			<div class="mt-3 grid gap-3 text-[17px] leading-8 text-pretty text-muted-foreground">
				{@render text()}
			</div>
		</div>
		<div class="min-w-0">{@render picture()}</div>
	</div>
</SpineStop>
