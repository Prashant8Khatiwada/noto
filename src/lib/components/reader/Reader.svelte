<script lang="ts">
	// The reader: pasted documentation as pages of documentation look, with its contents
	// beside it, and other sites' pages without leaving this one. Links inside anything
	// marked data-reading open here; with ⌘, or from a site that refuses, in a new tab.
	import { afterNavigate } from '$app/navigation';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import X from '@lucide/svelte/icons/x';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { contentsOf, minutesToRead } from '#lib/docs.js';
	import { frameUrl } from '#lib/framing.js';
	import { cn } from '#lib/utils.js';
	import { canShow, isRefused, read, reader } from './reader.svelte.js';

	const now = $derived(reader.stack.at(-1));
	const contents = $derived(now?.kind === 'text' ? contentsOf(now.text) : []);
	const top = $derived(Math.min(...contents.map((c) => c.level)));
	const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

	let page = $state<HTMLElement>();
	let here = $state(-1);
	let loaded = $state(false);
	$effect(() => {
		void now;
		loaded = false;
		here = contents[0]?.at ?? -1;
		page?.scrollTo({ top: 0 });
	});
	/** The heading being read: the last one above the middle of the page. */
	function onscroll() {
		if (!page) return;
		const line = page.getBoundingClientRect().top + 120;
		let at = contents[0]?.at ?? -1;
		for (const c of contents) {
			const el = document.getElementById(`doc-${c.at}`);
			if (el && el.getBoundingClientRect().top <= line) at = c.at;
		}
		here = at;
	}
	const go = (at: number) =>
		document.getElementById(`doc-${at}`)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});

	// ---- links that open here
	function linkOf(e: Event): HTMLAnchorElement | null {
		const a = e.target instanceof Element ? e.target.closest('a') : null;
		if (!a || !a.closest('[data-reading]')) return null;
		return /^https?:$/.test(a.protocol) && a.origin !== location.origin ? a : null;
	}
	// asked before the click, so that a site that refuses can still open in a tab at once
	function onpointerover(e: PointerEvent) {
		const a = linkOf(e);
		if (a) void canShow(a.href);
	}
	function onclick(e: MouseEvent) {
		if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const a = linkOf(e);
		if (!a || isRefused(a.href)) return;
		e.preventDefault();
		e.stopPropagation();
		read({ kind: 'site', title: a.textContent?.trim() || host(a.href), url: a.href });
	}
	afterNavigate(() => (reader.open = false));
</script>

<svelte:window onclickcapture={onclick} {onpointerover} />

{#snippet newTab(url: string, main = false)}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- another site -->
	<Button
		variant={main ? 'default' : 'ghost'}
		size={main ? 'default' : 'sm'}
		class={cn(!main && 'text-muted-foreground')}
		href={url}
		target="_blank"
		rel="noopener noreferrer nofollow"
	>
		<ExternalLink />
		<span class={cn(!main && 'max-sm:sr-only')}>Open in a new tab</span>
	</Button>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

<Dialog.Root bind:open={reader.open}>
	<Dialog.Content
		size="xl"
		showCloseButton={false}
		aria-describedby={undefined}
		data-reader
		class="h-[94dvh] gap-0 overflow-hidden p-0 pb-0 sm:h-[94dvh] sm:max-h-[94dvh] sm:max-w-[min(80rem,96vw)] sm:pb-0"
	>
		{#if now}
			<header class="flex h-14 shrink-0 items-center gap-2 border-b px-3 sm:px-5">
				{#if reader.stack.length > 1}
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label="Back"
						title="Back"
						onclick={() => reader.stack.pop()}
					>
						<ArrowLeft />
					</Button>
				{/if}
				<Dialog.Title class="min-w-0 truncate text-[15px] font-semibold">{now.title}</Dialog.Title>
				<span class="shrink-0 text-sm text-muted-foreground max-sm:hidden">
					{now.kind === 'site' ? host(now.url) : `${minutesToRead(now.text)} min`}
				</span>
				<span class="ml-auto flex shrink-0 items-center gap-1">
					{#if now.kind === 'site'}{@render newTab(now.url)}{/if}
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon-sm" aria-label="Close" title="Close">
								<X />
							</Button>
						{/snippet}
					</Dialog.Close>
				</span>
			</header>
			{#if now.kind === 'text'}
				<div class="flex min-h-0 flex-1">
					{#if contents.length > 2}
						<nav
							class="w-68 shrink-0 overflow-y-auto border-r py-6 pr-3 pl-5 text-sm max-lg:hidden"
							aria-label="Contents"
						>
							<ul class="grid gap-0.5">
								{#each contents as c (c.at)}
									<li style:padding-left="{(c.level - top) * 0.875}rem">
										<button
											type="button"
											aria-current={here === c.at ? 'location' : undefined}
											class={cn(
												'block w-full rounded-md px-2 py-1 text-left leading-5 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
												here === c.at ? 'font-medium text-primary' : 'text-muted-foreground'
											)}
											onclick={() => go(c.at)}
										>
											{c.title}
										</button>
									</li>
								{/each}
							</ul>
						</nav>
					{/if}
					<div
						bind:this={page}
						{onscroll}
						data-reading
						class="min-w-0 flex-1 overflow-y-auto px-5 pt-8 pb-24 outline-none sm:px-10 sm:pt-10"
					>
						<article class="mx-auto max-w-3xl">
							<h2 class="mb-6 text-3xl leading-10 font-semibold tracking-tight text-balance">
								{now.title}
							</h2>
							<Markdown
								text={now.text}
								filesBase={now.filesBase}
								plainTags={now.plainTags}
								doc
								class="text-base leading-7"
							/>
						</article>
					</div>
				</div>
			{:else}
				{#key now.url}
					{#await canShow(now.url)}
						<div class="grid flex-1 place-items-center" role="status" aria-label="Opening">
							<LoaderCircle class="size-6 animate-spin text-muted-foreground" />
						</div>
					{:then ok}
						{#if ok}
							<div class="relative min-h-0 flex-1 bg-white">
								{#if !loaded}
									<div
										class="absolute inset-0 grid place-items-center bg-popover"
										role="status"
										aria-label="Opening"
									>
										<LoaderCircle class="size-6 animate-spin text-muted-foreground" />
									</div>
								{/if}
								<!-- it may run its own scripts, but can't take this page anywhere -->
								<iframe
									src={frameUrl(now.url)}
									title={now.title}
									class="size-full border-0"
									sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
									allow="fullscreen; clipboard-write"
									referrerpolicy="strict-origin-when-cross-origin"
									onload={() => (loaded = true)}
								></iframe>
							</div>
						{:else}
							<div class="grid flex-1 place-items-center p-8 text-center">
								<div class="max-w-md">
									<h2 class="text-lg font-semibold">{host(now.url)} only opens on its own</h2>
									<p class="mt-2 mb-6 text-[15px] leading-7 text-muted-foreground">
										This site doesn’t allow its pages to be shown inside another one. To read it
										here, copy the page and paste it on a stop or in a note.
									</p>
									{@render newTab(now.url, true)}
								</div>
							</div>
						{/if}
					{/await}
				{/key}
			{/if}
		{/if}
	</Dialog.Content>
</Dialog.Root>
