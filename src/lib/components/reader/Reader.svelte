<script lang="ts">
	// The reader: pasted documentation as pages of documentation look, with its contents
	// beside it, other sites' pages without leaving this one, and pictures. Links inside
	// anything marked data-reading open here; with ⌘, in a new tab. A site that can't be
	// shown in a frame is read as text.
	import { tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import X from '@lucide/svelte/icons/x';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { contentsOf, minutesToRead, placesOf } from '#lib/docs.js';
	import { frameUrl } from '#lib/framing.js';
	import { cn } from '#lib/utils.js';
	import { canShow, read, reader, textOf } from './reader.svelte.js';

	const now = $derived(reader.stack.at(-1));
	type Text = { title: string; text: string; filesBase?: string; plainTags?: boolean };
	/** what became of a link: its page in a frame, its text, or neither */
	let site = $state.raw<'asking' | 'frame' | 'none' | Text>('asking');
	$effect(() => {
		if (now?.kind !== 'site') return;
		const { url, title } = now;
		let live = true;
		site = 'asking';
		void canShow(url).then(async (ok) => {
			const text = ok ? null : await textOf(url);
			if (live)
				site = ok
					? 'frame'
					: text
						? { ...text, title: text.title || title, plainTags: true }
						: 'none';
		});
		return () => (live = false);
	});
	const text = $derived<Text | null>(
		now?.kind === 'text' ? now : now?.kind === 'site' && typeof site === 'object' ? site : null
	);
	const contents = $derived(text ? contentsOf(text.text) : []);
	const find = $derived(placesOf(text?.text ?? ''));
	const top = $derived(Math.min(...contents.map((c) => c.level)));
	const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

	let page = $state<HTMLElement>();
	let here = $state(-1);
	let loaded = $state(false);
	$effect(() => {
		void now;
		void text;
		loaded = false;
		here = contents[0]?.at ?? -1;
		page?.scrollTo({ top: 0 });
		// a link to a place in it begins there
		const to = now?.kind === 'text' ? now.at : now?.kind === 'site' ? new URL(now.url).hash : '';
		const at = to && text ? find(to) : undefined;
		if (at === undefined) return;
		let live = true;
		void tick().then(() => live && document.getElementById(`doc-${at}`)?.scrollIntoView());
		return () => (live = false);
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

	/** A link to a heading of this same text. */
	const place = (href: string) => {
		const at = find(href);
		return at === undefined ? undefined : () => go(at);
	};

	// ---- links that open here
	function linkOf(e: Event): HTMLAnchorElement | null {
		const a = e.target instanceof Element ? e.target.closest('a') : null;
		if (!a?.closest('[data-reading]') || a.closest('[data-visit], [contenteditable=true]'))
			return null;
		return /^https?:$/.test(a.protocol) && a.origin !== location.origin ? a : null;
	}
	// asked before the click, so that it opens at once
	function onpointerover(e: PointerEvent) {
		const a = linkOf(e);
		if (a) void canShow(a.href);
	}
	function onclick(e: MouseEvent) {
		if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const picture =
			e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-picture]');
		const a = picture || linkOf(e);
		if (!a) return;
		e.preventDefault();
		e.stopPropagation();
		if (picture)
			read({ kind: 'picture', title: a.querySelector('img')?.alt || 'Picture', url: a.href });
		else read({ kind: 'site', title: a.textContent?.trim() || host(a.href), url: a.href });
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
		<span class={cn(!main && 'max-sm:sr-only')}>
			{now?.kind === 'picture' ? 'Open in a new tab' : 'Visit the site'}
		</span>
	</Button>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

{#snippet opening()}
	<div class="grid flex-1 place-items-center" role="status" aria-label="Opening">
		<LoaderCircle class="size-6 animate-spin text-muted-foreground" />
	</div>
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
					{[now.kind === 'site' && host(now.url), text && `${minutesToRead(text.text)} min`]
						.filter(Boolean)
						.join(' · ')}
				</span>
				<span class="ml-auto flex shrink-0 items-center gap-1">
					{#if now.kind !== 'text'}{@render newTab(now.url)}{/if}
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon-sm" aria-label="Close" title="Close">
								<X />
							</Button>
						{/snippet}
					</Dialog.Close>
				</span>
			</header>
			{#if now.kind === 'picture'}
				<div class="grid min-h-0 flex-1 place-items-center overflow-auto bg-muted/40 p-4 sm:p-8">
					<img
						src={now.url}
						alt={now.title}
						class="max-h-full max-w-full rounded-lg object-contain"
					/>
				</div>
			{:else if text}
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
								{text.title}
							</h2>
							<Markdown
								text={text.text}
								filesBase={text.filesBase}
								plainTags={text.plainTags}
								doc
								{place}
								class="text-base leading-7"
							/>
							{#if now.kind === 'site'}
								<p class="mt-12 border-t pt-5 text-sm leading-6 text-muted-foreground">
									This is the text of a page of {host(now.url)}, which can’t be shown here as it
									looks there. Examples you can try and some pictures are only on the site.
								</p>
							{/if}
						</article>
					</div>
				</div>
			{:else if now.kind === 'site' && site === 'frame'}
				<div class="relative min-h-0 flex-1 bg-white">
					{#if !loaded}
						<div class="absolute inset-0 grid bg-popover">{@render opening()}</div>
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
			{:else if now.kind === 'site' && site === 'none'}
				<div class="grid flex-1 place-items-center p-8 text-center">
					<div class="max-w-md">
						<h2 class="text-lg font-semibold">{host(now.url)} only opens on its own</h2>
						<p class="mt-2 mb-6 text-[15px] leading-7 text-muted-foreground">
							This page can’t be read here. You can copy it and paste it on a stop or in a note.
						</p>
						{@render newTab(now.url, true)}
					</div>
				</div>
			{:else}{@render opening()}{/if}
		{/if}
	</Dialog.Content>
</Dialog.Root>
