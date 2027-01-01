<script lang="ts">
	// A PDF in a text: how its first page begins, its name and how long it is. A click opens it in
	// the reader.
	import FileText from '@lucide/svelte/icons/file-text';
	import { coverOf, type Cover } from '#lib/pdf.js';

	let { href, name }: { href: string; name: string } = $props();
	const WIDTH = 256;
	let card = $state<HTMLElement>();
	let cover = $state.raw<Cover | null>(null);
	$effect(() => {
		const url = href;
		if (!card) return;
		let live = true;
		// a page of notes may have many: each is only fetched once it's near
		const near = new IntersectionObserver(
			(seen) => {
				if (!seen.some((s) => s.isIntersecting)) return;
				near.disconnect();
				void coverOf(url, WIDTH).then((c) => live && (cover = c));
			},
			{ rootMargin: '300px' }
		);
		near.observe(card);
		return () => {
			live = false;
			near.disconnect();
		};
	});
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- a file, its address is made by who shows it -->
<a
	bind:this={card}
	{href}
	target="_blank"
	rel="noopener"
	title="Read it"
	data-pdf={name}
	class="my-1 flex w-64 max-w-full flex-col overflow-hidden rounded-lg border bg-card text-left text-foreground no-underline transition-colors hover:border-primary/40"
	onclick={(e) => e.stopPropagation()}
>
	<span class="grid h-36 place-items-center overflow-hidden border-b bg-muted">
		{#if cover}
			<img src={cover.src} alt="" class="size-full object-cover object-top" />
		{:else}
			<FileText class="size-7 text-muted-foreground" aria-hidden="true" />
		{/if}
	</span>
	<span class="px-3 py-2">
		<span class="block truncate text-sm leading-5 font-medium">{name}</span>
		<span class="block text-xs leading-5 text-muted-foreground">
			PDF{cover ? ` · ${cover.pages} ${cover.pages === 1 ? 'page' : 'pages'}` : ''}
		</span>
	</span>
</a>
