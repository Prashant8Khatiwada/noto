<script lang="ts">
	// A video in a text: its picture, its title and where it's from. A click plays it in the
	// reader.
	import Play from '@lucide/svelte/icons/play';
	import { aboutVideo } from '#lib/components/reader/reader.svelte.js';
	import { runsFor, videoOf, type AboutVideo } from '#lib/video.js';

	/** name: what the writer called it, if anything */
	let { href, name = '' }: { href: string; name?: string } = $props();
	const video = $derived(videoOf(href));
	let card = $state<HTMLElement>();
	let about = $state.raw<AboutVideo | null>(null);
	let broken = $state(false);
	$effect(() => {
		const url = href;
		about = null;
		broken = false;
		if (!card) return;
		let live = true;
		// a page of notes may have many: each is only asked about once it's near
		const near = new IntersectionObserver(
			(seen) => {
				if (!seen.some((s) => s.isIntersecting)) return;
				near.disconnect();
				void aboutVideo(url).then((a) => live && (about = a));
			},
			{ rootMargin: '300px' }
		);
		near.observe(card);
		return () => {
			live = false;
			near.disconnect();
		};
	});
	const fileName = $derived.by(() => {
		const last = new URL(href).pathname.split('/').at(-1) ?? '';
		try {
			return decodeURIComponent(last);
		} catch {
			return last;
		}
	});
	/** '' while it isn't known: the reader asks for it then */
	const title = $derived(name || about?.title || (video?.file ? fileName : ''));
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- another site -->
<a
	bind:this={card}
	{href}
	target="_blank"
	rel="noopener noreferrer nofollow"
	title="Play it here"
	data-video={title}
	class="group/video my-1 flex w-72 max-w-full flex-col overflow-hidden rounded-lg border bg-card text-left text-foreground no-underline transition-colors hover:border-primary/40"
	onclick={(e) => e.stopPropagation()}
>
	<span class="relative grid aspect-video place-items-center overflow-hidden border-b bg-muted">
		{#if about?.picture && !broken}
			<img
				src={about.picture}
				alt=""
				referrerpolicy="no-referrer"
				class="absolute inset-0 size-full object-cover"
				onerror={() => (broken = true)}
			/>
		{/if}
		<span
			class="relative grid size-11 place-items-center rounded-full bg-black/65 text-white transition-colors group-hover/video:bg-primary group-hover/video:text-primary-foreground"
		>
			<Play class="ml-0.5 size-5 fill-current" aria-hidden="true" />
		</span>
	</span>
	<span class="px-3 py-2">
		<span class="line-clamp-2 text-sm leading-5 font-medium">
			{title || `Video on ${video?.site}`}
		</span>
		<span class="block text-xs leading-5 text-muted-foreground">
			{video?.site}{about?.seconds ? ` · ${runsFor(about.seconds)}` : ''}
		</span>
	</span>
</a>
