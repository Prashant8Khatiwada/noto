<script lang="ts">
	// The reader: pasted documentation as pages of documentation look, with its contents
	// beside it, other sites' pages without leaving this one, and pictures. Links inside
	// anything marked data-reading open here; with ⌘, in a new tab. A site that can't be
	// shown in a frame is read as text.
	import { onMount, tick, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { page as app } from '$app/state';
	import { afterNavigate, goto } from '$app/navigation';
	import ALargeSmall from '@lucide/svelte/icons/a-large-small';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Check from '@lucide/svelte/icons/check';
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import Clock from '@lucide/svelte/icons/clock';
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import Highlighter from '@lucide/svelte/icons/highlighter';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import ListTree from '@lucide/svelte/icons/list-tree';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import Minimize2 from '@lucide/svelte/icons/minimize-2';
	import X from '@lucide/svelte/icons/x';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { minutesFor, outlineOf, placesOf, sumOf, weigh, withoutContents } from '#lib/docs.js';
	import { videoOf } from '#lib/video.js';
	import { cn } from '#lib/utils.js';
	import { progress, raceOf, spent, ticking } from '#lib/reading-clock.js';
	import { PaceMeter } from '#lib/pace.js';
	import { dayLabel, todayIn } from '#lib/utils/day.js';
	import { paceNow, wpmFor } from './pace.svelte.js';
	import { hashed } from '#lib/marks.js';
	import Contents from './Contents.svelte';
	import Marks from './Marks.svelte';
	import { learnPace, marks, openMarks } from './marks.svelte.js';
	import Finish from './Finish.svelte';
	import MarksList from './MarksList.svelte';
	import ReadingTime from './ReadingTime.svelte';
	import { textStyle, themeStyle } from '#lib/reading.js';
	import { loadLook, look, setLook } from './look.svelte.js';
	import { aboutVideo, canShow, read, reader, textOf, type Place } from './reader.svelte.js';
	import TextSize from './TextSize.svelte';
	import PdfPages from './PdfPages.svelte';
	import Themes from './Themes.svelte';
	import VideoPlayer from './VideoPlayer.svelte';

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
	/** a video that's only an address in the text goes by the title its site gives */
	let titled = $state('');
	$effect(() => {
		titled = '';
		if (now?.kind !== 'video' || (now.title && !/^https?:/.test(now.title))) return;
		let live = true;
		void aboutVideo(now.url).then((a) => live && (titled = a?.title ?? ''));
		return () => (live = false);
	});
	const whole = $derived<Text | null>(
		now?.kind === 'text' ? now : now?.kind === 'site' && typeof site === 'object' ? site : null
	);
	/** without its author's contents: ours are beside it */
	const text = $derived(whole && { ...whole, text: withoutContents(whole.text) });
	const contents = $derived(text ? outlineOf(text.text) : []);
	const find = $derived(placesOf(text?.text ?? ''));
	// ---- marks and time: only for who is signed in
	const doc = $derived.by(() => {
		if (!app.data.user || !reader.open || (now?.kind !== 'text' && now?.kind !== 'site')) return '';
		if (now.kind === 'text')
			return now.doc ?? `text:${hashed(`${now.title}\n${now.text.slice(0, 300)}`)}`;
		return site === 'frame' || typeof site === 'object' ? `site:${hashed(now.url)}` : '';
	});
	const name = $derived((now?.title ?? '').slice(0, 300));
	$effect(() => {
		const of = doc;
		return untrack(() => openMarks(of, name));
	});
	let marker = $state<{
		bookmark: () => void;
		highlight: () => boolean;
		close: () => boolean;
		show: (id: string) => void;
	}>();
	let marked = $state(false);
	let order = $state<string[]>([]);
	let listing = $state(false);
	/** it began where they stopped last time */
	let resumed = $state(false);
	$effect(() => {
		if (!resumed) return;
		const gone = setTimeout(() => (resumed = false), 7000);
		return () => clearTimeout(gone);
	});
	/** opened at a heading */
	const asked = $derived(
		now?.kind === 'text' ? !!now.at : now?.kind === 'site' ? !!new URL(now.url).hash : false
	);
	/** how long they read this, in seconds */
	let seconds = $state(0);
	/** they stopped the time */
	let held = $state(false);
	let claimed = $state(0);
	/** what each part of it counts for: code and pictures take longer than sentences */
	const weights = $derived(text ? weigh(text.text) : []);
	const words = $derived(sumOf(weights));
	/** the pace known when it was opened: how long it takes doesn't change while one reads */
	const pace = $derived.by(() => {
		void [now, reader.open];
		return untrack(paceNow);
	});
	const wpm = $derived(wpmFor(doc));
	const minutes = $derived(words && minutesFor(words, wpm));
	// what is read here teaches how long the next one will take, once this one is finished
	$effect(() => {
		if (!started || !words) return;
		const meter = new PaceMeter();
		const all = words;
		const which = doc;
		return untrack(() => {
			const look = setInterval(() => {
				const at = document.hidden ? null : passed();
				if (!at || !marks.loaded) return;
				const read = meter.step(at.top * all, at.screen * all, seconds - claimed);
				if (read) learnPace(which, read);
			}, 1000);
			return () => clearInterval(look);
		});
	});
	/** "Start reading": the time runs */
	const started = $derived(!!doc && look.time && reader.reading.includes(doc));
	function start() {
		if (!doc || started) return;
		// read again, it begins at the top
		if (went) page?.scrollTo({ top: 0 });
		marks.over = held = false;
		listed = resumed = false;
		reader.reading.push(doc);
		(page ?? framed)?.focus({ preventScroll: true });
	}
	const begin = $derived(
		marks.seconds >= 1 ? 'Continue reading' : marks.times ? 'Read again' : 'Start reading'
	);
	/** read to the end, and not begun again: how that went */
	const went = $derived.by(() => {
		const { last } = marks;
		if (!last || started || marks.seconds >= 1) return null;
		const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
		const day = dayLabel(todayIn(zone, new Date(last.at)), todayIn(zone));
		const when = /\d/.test(day) ? `on ${day}` : day.toLowerCase();
		const took = spent(last.seconds);
		const off = Math.floor(last.seconds / 60) - minutes;
		const speed = took ? Math.round((words / last.seconds) * 60) : 0;
		return {
			says: `Finished ${when}${took && ` in ${took}`}`,
			more: [
				took &&
					minutes &&
					(off ? `${Math.abs(off)} min ${off > 0 ? 'more' : 'less'} than expected` : 'as expected'),
				// skimmed, or left lying: that's no pace
				speed >= 40 && speed <= 700 && `${speed} words a minute`,
				marks.times > 1 && `read ${marks.times} times`
			]
				.filter(Boolean)
				.join(' · ')
		};
	});
	let asking = $state(false);
	/** nothing moved for a while, or they're somewhere else */
	let still = $state(false);
	let timer = $state<{ goOn: () => void }>();
	function toggle() {
		if (still) timer?.goOn();
		else held = !held;
	}
	// ---- "Done": first how it went, and the clock stands still meanwhile
	let finishing = $state(false);
	let wasHeld = false;
	function done() {
		wasHeld = held;
		if (started) held = true;
		finishing = true;
	}
	$effect(() => {
		if (finishing) return;
		untrack(() => {
			if (started && !wasHeld) held = false;
		});
	});
	async function stop() {
		reader.reading = reader.reading.filter((d) => d !== doc);
		// the clock saves what it has
		await tick();
	}
	/** how much of it has been read, from 0 to 1 */
	let far = $state(0);
	/** the time against the length of the text: 1 = all of it is used */
	const ran = $derived(minutes ? Math.min(1, seconds / (minutes * 60)) : 0);
	/** by how many seconds the text is ahead of the time; below 0 it's behind */
	const lead = $derived(minutes ? far * minutes * 60 - seconds : 0);
	const race = $derived(minutes && look.race ? raceOf(lead) : '');
	const time = $derived(progress(doc && look.time ? seconds : 0, minutes));
	const inWords = $derived(
		[
			minutes && `About ${minutes} min to read${pace.known ? ' at your pace' : ''}.`,
			doc && look.time && spent(seconds) && `You’ve read for ${spent(seconds)}.`
		]
			.filter(Boolean)
			.join(' ')
	);

	const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

	let page = $state<HTMLElement>();
	let framed = $state<HTMLIFrameElement>();
	let here = $state(-1);
	let loaded = $state(false);
	let listed = $state(false);
	/** on the way to a heading that was picked: it stays the one marked */
	let going: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		void now;
		void text;
		loaded = false;
		far = 0;
		listed = false;
		here = contents[0]?.at ?? -1;
		page?.scrollTo({ top: 0 });
		if (page && text && resume) {
			const back = resume;
			resume = null;
			void tick().then(() => goBackTo(back));
			return;
		}
		// a link to a place in it begins there
		const to = now?.kind === 'text' ? now.at : now?.kind === 'site' ? new URL(now.url).hash : '';
		const at = to && text ? find(to) : undefined;
		if (at === undefined) return;
		let live = true;
		void tick().then(() => live && document.getElementById(`doc-${at}`)?.scrollIntoView());
		return () => (live = false);
	});
	// ---- the line being read: it stays there when the text changes its size, and is where
	// one comes back to from the settings
	let resume: Place | null = null;
	const parts = () => page?.querySelector('.doc')?.children;
	function placeNow(): Place | null {
		const all = parts();
		if (!page || !all?.length || page.scrollTop < 1) return null;
		return placeAt(all, page.getBoundingClientRect().top);
	}
	/** The part a height on the screen goes through, and how far into it. */
	function placeAt(all: HTMLCollection, y: number): Place {
		let from = 0;
		let to = all.length - 1;
		while (from < to) {
			const mid = (from + to) >> 1;
			if (all[mid].getBoundingClientRect().bottom > y) to = mid;
			else from = mid + 1;
		}
		const box = all[from].getBoundingClientRect();
		return { part: from, into: (y - box.top) / (box.height || 1) };
	}
	/** what stands above each part, in words */
	const above = $derived.by(() => {
		let sum = 0;
		return weights.map((w) => (sum += w) - w);
	});
	/** How much of the text is above the page, and how much on it, from 0 to 1. */
	function passed() {
		const all = parts();
		if (!page?.clientHeight || !words || !all?.length || all.length !== weights.length) return null;
		const box = page.getBoundingClientRect();
		const until = (y: number) => {
			const { part, into } = placeAt(all, y);
			const read = above[part] + Math.max(0, Math.min(1, into)) * weights[part];
			return Math.min(1, read / words);
		};
		const top = until(box.top);
		return { top, screen: Math.max(0, until(box.bottom) - top) };
	}
	function goBackTo({ part, into }: Place) {
		const box = parts()?.[part]?.getBoundingClientRect();
		if (!page || !box) return;
		// it grows into place when it opens: what's measured then is smaller than it will be
		const own = page.getBoundingClientRect();
		const scale = own.width / page.offsetWidth || 1;
		page.scrollTop += (box.top + into * box.height - own.top) / scale;
	}
	onMount(loadLook);
	const shape = $derived(textStyle(look));
	const theme = $derived(themeStyle(look.theme, look.colours));

	// ---- nothing but the text: the reader fills the window, and the window the screen. The
	// whole page goes full screen, not the reader, or its menus would be left behind it.
	let full = $state(false);
	function setFull(on: boolean) {
		full = on;
		const root = document.documentElement;
		// where that isn't possible (an iPhone) it still fills the window
		if (on) void root.requestFullscreen?.().catch(() => {});
		else if (document.fullscreenElement === root) void document.exitFullscreen().catch(() => {});
	}
	$effect(() => {
		if (!reader.open && untrack(() => full)) setFull(false);
	});
	let before: Place | null = null;
	$effect.pre(() => {
		void [shape, full];
		before = untrack(placeNow);
	});
	$effect(() => {
		void [shape, full];
		if (before) untrack(() => goBackTo(before!));
	});

	const settings = `${resolve('/(app)/settings')}?section=reading`;
	const address = (url: Pick<URL, 'pathname' | 'search' | 'hash'>) =>
		url.pathname + url.search + url.hash;
	function toSettings() {
		reader.away = { href: address(app.url), title: now?.title ?? '', place: placeNow() };
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
		void goto(settings);
	}

	/** once a frame is enough */
	let frame = 0;
	const onscroll = () => (frame ||= requestAnimationFrame(follow));
	/** The heading being read: the last one that has reached the top of the page. */
	function follow() {
		frame = 0;
		if (!page) return;
		const rest = page.scrollHeight - page.clientHeight;
		const scrolled = rest > 0 ? Math.min(1, page.scrollTop / rest) : 0;
		// by what was read, not by how tall it is; the last screen counts bit by bit
		const gone = passed();
		far = gone ? Math.min(1, gone.top + gone.screen * scrolled) : scrolled;
		if (going) return;
		const line = page.getBoundingClientRect().top + 120;
		// they're in order: halve the list instead of measuring all of it
		let from = 0;
		let to = contents.length - 1;
		while (from < to) {
			const mid = (from + to + 1) >> 1;
			const el = document.getElementById(`doc-${contents[mid].at}`);
			if (el && el.getBoundingClientRect().top <= line) from = mid;
			else to = mid - 1;
		}
		const at = contents[from]?.at ?? -1;
		// the last ones may be too short to get to the top
		here = rest > 0 && page.scrollTop >= rest - 2 ? (contents.at(-1)?.at ?? -1) : at;
	}
	const arrived = () => {
		clearTimeout(going);
		going = undefined;
	};
	function go(at: number) {
		if (contents.some((c) => c.at === at)) here = at;
		listed = false;
		clearTimeout(going);
		// not every browser says when it's there
		going = setTimeout(arrived, 1500);
		toPage();
		document.getElementById(`doc-${at}`)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
	}

	// ---- the arrows, Page Up and Down, Home, End and Space scroll what is read: it has the
	// focus from the start, and gets it back from the buttons around it
	const toPage = () => page?.focus({ preventScroll: true });
	$effect(() => {
		if (page && (text || now?.kind === 'pdf')) untrack(toPage);
	});
	function onkeydown(e: KeyboardEvent) {
		if (finishing) return;
		if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
		// writing a note
		if (e.target instanceof HTMLTextAreaElement) return;
		if (e.key === 'b' && marker) {
			e.preventDefault();
			return marker.bookmark();
		}
		if (e.key === 'h' && marker?.highlight()) return e.preventDefault();
		if (e.key === 'p' && doc && look.time) {
			e.preventDefault();
			if (started) toggle();
			else start();
			return;
		}
		if (e.key === 'f') {
			e.preventDefault();
			return setFull(!full);
		}
		if (held || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
		if (page) {
			if (e.target instanceof Node && page.contains(e.target)) return; // the browser does it
			e.preventDefault();
			toPage();
			page.scrollBy({ top: e.key === 'ArrowDown' ? 60 : -60 });
		} else if (framed) {
			// another site's page scrolls by itself, once it has the focus
			e.preventDefault();
			framed.focus();
		}
	}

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
		if (a) void (videoOf(a.href) ? aboutVideo(a.href) : canShow(a.href));
	}
	function onclick(e: MouseEvent) {
		if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		const picture =
			e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-picture]');
		const pdf = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-pdf]');
		const video =
			e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-video]');
		const a = picture || pdf || video || linkOf(e);
		if (!a) return;
		e.preventDefault();
		e.stopPropagation();
		if (picture)
			read({ kind: 'picture', title: a.querySelector('img')?.alt || 'Picture', url: a.href });
		else if (pdf) read({ kind: 'pdf', title: pdf.dataset.pdf || 'PDF', url: a.href });
		else if (video)
			read({
				kind: 'video',
				title: video.dataset.video ?? '',
				url: a.href
			});
		else read({ kind: 'site', title: a.textContent?.trim() || host(a.href), url: a.href });
	}
	afterNavigate(({ to }) => {
		const { away } = reader;
		const at = to ? address(to.url) : '';
		if (away && at === settings) reader.open = false;
		else {
			reader.away = null;
			reader.open = !!away && at === away.href;
			if (reader.open) resume = away!.place;
		}
	});
</script>

<svelte:window onclickcapture={onclick} {onpointerover} />
<!-- left with Esc or by the browser itself -->
<svelte:document onfullscreenchange={() => document.fullscreenElement || (full = false)} />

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
			{now?.kind === 'site'
				? 'Visit the site'
				: now?.kind === 'video' && !videoOf(now.url)?.file
					? `Watch on ${videoOf(now.url)?.site}`
					: 'Open in a new tab'}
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
		{onkeydown}
		onEscapeKeydown={(e: KeyboardEvent) => {
			// first what's open over the text, then full screen, then the reader
			if (marker?.close()) return e.preventDefault();
			if (!full) return;
			e.preventDefault();
			setFull(false);
		}}
		onOpenAutoFocus={(e: Event) => {
			if (!page) return;
			e.preventDefault();
			toPage();
		}}
		style={[theme, shape].filter(Boolean).join(';')}
		class={cn(
			'h-[94dvh] gap-0 overflow-hidden p-0 pb-0 sm:h-[94dvh] sm:max-h-[94dvh] sm:max-w-[min(80rem,96vw)] sm:pb-0',
			look.width === 'full' && 'sm:max-w-[96vw]',
			full &&
				'h-dvh max-h-dvh rounded-none ring-0 sm:h-dvh sm:max-h-dvh sm:max-w-none sm:rounded-none'
		)}
	>
		{#if now}
			<header
				class="relative z-40 flex h-14 shrink-0 items-center gap-2 border-b bg-popover px-3 sm:px-5"
			>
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
				<Dialog.Title
					class={cn('min-w-0 truncate text-[15px] font-semibold', started && 'max-sm:sr-only')}
				>
					{titled || now.title || 'Video'}
				</Dialog.Title>
				{#if now.kind === 'site' || now.kind === 'video'}
					<span class="shrink-0 text-[13px] text-muted-foreground max-sm:hidden">
						{host(now.url)}
					</span>
				{/if}
				<span class="ml-auto flex shrink-0 items-center gap-1">
					{#if doc && look.time}
						{#if started}
							<!-- the clock is also what stops it -->
							<Button
								variant="ghost"
								size="sm"
								class={cn('px-2.5 text-[15px] tabular-nums', (held || still) && 'text-primary')}
								aria-label={held || still ? 'Go on' : 'Pause'}
								title="{inWords} {held || still ? 'Go on' : 'Pause'} (P)"
								data-clock
								onclick={toggle}
							>
								{#if held || still}<Play />{:else}<Pause />{/if}
								<span data-spent>
									{#if held || still}<span class="max-sm:hidden">
											Paused at&nbsp;
										</span>{/if}{ticking(seconds)}
									{#if minutes}
										<span class="font-normal text-muted-foreground max-sm:hidden">
											of {minutes} min
										</span>
									{/if}
								</span>
							</Button>
							{#if race && !held && !still}
								<span
									class={cn(
										'mr-2 text-[13px] whitespace-nowrap tabular-nums max-md:hidden',
										race.endsWith('ahead') && 'text-primary',
										race.endsWith('behind') && 'text-foreground',
										race === 'on pace' && 'text-muted-foreground'
									)}
									title="The line is how far you’ve read, the dot is your time"
									data-race
								>
									{race}
								</span>
							{/if}
							<!-- another site's page has no end we could see -->
							{#if held && !text}
								<Button variant="outline" size="sm" class="mr-1" onclick={done}>Done</Button>
							{/if}
						{/if}
					{:else if time}
						<span
							class="mr-2 flex items-center gap-1.5 text-[13px] whitespace-nowrap text-muted-foreground tabular-nums max-sm:hidden"
							title={inWords}
						>
							<Clock class="size-3.5" aria-hidden="true" />
							{time}
						</span>
					{/if}
					{#if contents.length}
						<Popover.Root bind:open={listed}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										variant="ghost"
										size="sm"
										class="text-muted-foreground lg:hidden"
									>
										<ListTree /> <span class="max-sm:sr-only">Contents</span>
									</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content
								align="end"
								class="w-80 max-w-[calc(100vw-2rem)] p-0"
								style={[theme, shape].filter(Boolean).join(';')}
							>
								<Contents {contents} {here} {go} class="max-h-[60dvh] p-4" />
							</Popover.Content>
						</Popover.Root>
					{/if}
					{#if text && doc}
						<Button
							variant="ghost"
							size="icon-sm"
							class={cn('text-muted-foreground', marked && 'text-primary')}
							aria-label="Bookmark"
							aria-pressed={marked}
							title={marked ? 'Take the bookmark off (B)' : 'Bookmark this place (B)'}
							onclick={() => marker?.bookmark()}
						>
							<Bookmark class={cn(marked && 'fill-current')} />
						</Button>
						<Popover.Root bind:open={listing}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										variant="ghost"
										size="sm"
										class="px-2 text-muted-foreground"
										aria-label="Highlights and bookmarks"
										title="Highlights and bookmarks"
									>
										<Highlighter />
										{#if marks.list.length}
											<span class="text-xs tabular-nums">{marks.list.length}</span>
										{/if}
									</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content align="end" class="w-88 max-w-[calc(100vw-2rem)] p-0" style={theme}>
								<MarksList
									{order}
									show={(id: string) => {
										listing = false;
										marker?.show(id);
									}}
								/>
							</Popover.Content>
						</Popover.Root>
					{/if}
					{#if text}
						<Popover.Root>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										variant="ghost"
										size="icon-sm"
										class={cn('text-muted-foreground', held && 'max-sm:hidden')}
										aria-label="How it looks"
										title="How it looks"
									>
										<ALargeSmall />
									</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content
								align="end"
								class="grid w-88 max-w-[calc(100vw-2rem)] gap-4 p-4"
								data-reading-look
							>
								<Themes />
								<div class="flex items-center justify-between gap-4">
									<span class="text-sm font-medium">Text size</span>
									<TextSize />
								</div>
								<label
									class="flex items-center justify-between gap-4 text-sm font-medium max-sm:hidden"
								>
									Full width
									<Switch
										bind:checked={
											() => look.width === 'full', (v) => setLook({ width: v ? 'full' : 'usual' })
										}
									/>
								</label>
								{#if app.data.user}
									<Button variant="outline" onclick={toSettings}>More reading settings</Button>
								{/if}
							</Popover.Content>
						</Popover.Root>
					{/if}
					{#if now.kind !== 'text'}{@render newTab(now.url)}{/if}
					<Button
						variant="ghost"
						size="icon-sm"
						class={cn('text-muted-foreground', held && 'max-sm:hidden')}
						aria-label={full ? 'Leave full screen' : 'Full screen'}
						title={full ? 'Leave full screen (F or Esc)' : 'Full screen (F)'}
						onclick={() => setFull(!full)}
					>
						{#if full}<Minimize2 />{:else}<Maximize2 />{/if}
					</Button>
					<Dialog.Close>
						{#snippet child({ props })}
							<Button {...props} variant="ghost" size="icon-sm" aria-label="Close" title="Close">
								<X />
							</Button>
						{/snippet}
					</Dialog.Close>
				</span>
				{#if text}
					<!-- how far they are; while reading, the dot is where their time is: a small race -->
					<span
						class={cn(
							'absolute inset-x-0 -bottom-px h-0.5 origin-left bg-primary',
							started && 'h-1'
						)}
						style:transform="scaleX({far})"
						aria-hidden="true"
						data-far
					></span>
					{#if started && minutes && look.race}
						<Tooltip.Root delayDuration={100}>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<!-- larger than it looks, to be easy to point at -->
									<button
										{...props}
										type="button"
										class="group/dot absolute -bottom-3 z-10 grid size-6 -translate-x-1/2 cursor-help place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 motion-safe:transition-[left] motion-safe:duration-1000 motion-safe:ease-linear"
										style:left="clamp(0.75rem, {ran * 100}%, calc(100% - 0.75rem))"
										aria-label="Your time"
										data-runner
									>
										<span
											class="size-3 rounded-full border-2 border-popover bg-foreground transition-transform group-hover/dot:scale-125"
										></span>
									</button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content
								side="bottom"
								class="block max-w-64 px-3.5 py-2.5 text-[13px] leading-5"
								style={theme}
								data-runner-says
							>
								<span class="block font-medium">
									The dot is your time: {ticking(seconds)} of {minutes} min
								</span>
								<span class="mt-0.5 block text-muted-foreground">
									The line is how far you’ve read.
									{race === 'on pace' ? 'You’re right on your pace.' : `You’re ${race}.`}
								</span>
							</Tooltip.Content>
						</Tooltip.Root>
					{/if}
				{/if}
			</header>
			{#if now.kind === 'picture'}
				<div class="grid min-h-0 flex-1 place-items-center overflow-auto bg-muted/40 p-4 sm:p-8">
					<img
						src={now.url}
						alt={now.title}
						class="max-h-full max-w-full rounded-lg object-contain"
					/>
				</div>
			{:else if now.kind === 'pdf'}
				<div
					bind:this={page}
					data-reading
					tabindex="-1"
					class="min-h-0 flex-1 overflow-y-auto bg-muted/40 p-4 outline-none sm:p-8"
				>
					<PdfPages url={now.url} />
				</div>
			{:else if now.kind === 'video'}
				{#key now.url}<VideoPlayer url={now.url} title={titled || now.title} />{/key}
			{:else if text}
				<div class="flex min-h-0 flex-1">
					{#if contents.length}
						<Contents
							{contents}
							{here}
							{go}
							class="w-[clamp(18rem,calc(var(--read-size)*17),24rem)] shrink-0 border-r py-7 pr-4 pl-6 max-lg:hidden"
						/>
					{/if}
					<div
						bind:this={page}
						{onscroll}
						onscrollend={arrived}
						data-reading
						tabindex="-1"
						class="relative min-w-0 flex-1 overflow-y-auto px-5 pt-8 pb-24 outline-none sm:px-10 sm:pt-10"
					>
						<article class="reading-text mx-auto">
							<h2 class="reading-title mb-[0.8em] font-semibold tracking-tight text-balance">
								{text.title}
							</h2>
							<Markdown
								text={text.text}
								filesBase={text.filesBase}
								plainTags={text.plainTags}
								doc
								{place}
							/>
							{#if now.kind === 'site'}
								<p class="mt-12 border-t pt-5 text-sm leading-6 text-muted-foreground">
									This is the text of a page of {host(now.url)}, which can’t be shown here as it
									looks there. Examples you can try and some pictures are only on the site.
								</p>
							{/if}
							{#if doc}
								<div class="mt-14 grid justify-items-center gap-3 border-t pt-8" data-end>
									<p class="text-sm leading-6 text-muted-foreground">You’re at the end.</p>
									<!-- finished already, the bar below says how it went -->
									{#if !went || !look.time}
										<Button onclick={done}><Check /> Done</Button>
									{/if}
								</div>
							{/if}
						</article>
						{#if doc && page}
							{#key `${doc} ${text.text.length}`}
								<Marks
									bind:this={marker}
									{page}
									of={doc}
									goOn={!asked}
									bind:marked
									bind:order
									bind:resumed
								/>
							{/key}
						{/if}
					</div>
				</div>
			{:else if now.kind === 'site' && site === 'frame'}
				<div class="relative min-h-0 flex-1 bg-white">
					{#if !loaded}
						<div class="absolute inset-0 grid bg-popover">{@render opening()}</div>
					{/if}
					<!-- it may run its own scripts, but can't take this page anywhere -->
					<iframe
						bind:this={framed}
						src={now.url}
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
			{#if doc && !started && !asking && !finishing && marks.tried && (look.time || resumed)}
				<!-- where everything the reader says appears: near the text, away from the buttons -->
				<div
					data-begin
					class="absolute inset-x-0 bottom-6 z-20 mx-auto flex w-fit max-w-[calc(100%-2rem)] animate-in flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-xl border bg-popover p-2 text-sm text-popover-foreground shadow-lg fade-in slide-in-from-bottom-2"
				>
					{#if resumed}
						<span class="pl-2" role="status" data-resumed>You stopped here last time</span>
						<Button
							variant="ghost"
							size="sm"
							onclick={() => {
								resumed = false;
								toPage();
								page?.scrollTo({ top: 0 });
							}}
						>
							Start from the top
						</Button>
					{:else if went}
						<span class="flex items-start gap-2 pl-2 leading-5" data-went>
							<Check class="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
							<span>
								<span class="font-medium">{went.says}</span>
								{#if went.more}
									<span class="block text-[13px] text-muted-foreground">{went.more}</span>
								{/if}
							</span>
						</span>
					{:else if time}
						<span class="pl-2 text-muted-foreground tabular-nums" title={inWords}>{time}</span>
					{/if}
					{#if look.time}
						<Button
							size="sm"
							variant={went ? 'outline' : 'default'}
							title="{begin} (P)"
							onclick={start}
						>
							{#if !went}<Play />{/if}
							{begin}
						</Button>
					{/if}
				</div>
			{/if}
			{#if doc && look.time}
				{#key doc}
					<ReadingTime
						{doc}
						title={name}
						framed={site === 'frame' && now.kind === 'site'}
						onScreen={() => {
							const at = passed();
							return at ? ((at.screen * words) / wpm) * 60 : null;
						}}
						bind:read={seconds}
						{started}
						{start}
						bind:asking
						bind:held
						bind:still
						bind:this={timer}
						{finishing}
						bind:claimed
					/>
				{/key}
			{/if}
		{/if}
	</Dialog.Content>
</Dialog.Root>

{#if doc}
	<Finish
		bind:open={finishing}
		{doc}
		title={name}
		{seconds}
		{minutes}
		{words}
		style={theme}
		{stop}
		onfinished={() => (reader.open = false)}
	/>
{/if}
