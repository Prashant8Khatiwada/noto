<script lang="ts">
	// The marks on the text itself: words are chosen and get a colour, a click on coloured words
	// changes or removes it, and bookmarks hang in the margin. The colours are painted by the
	// browser over the text (CSS highlights), so the text itself isn't touched.
	import { onMount, untrack } from 'svelte';
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import Copy from '@lucide/svelte/icons/copy';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { BEFORE, locate, MARKERS, markers, type Mark, type Marker } from '#lib/marks.js';
	import { cn } from '#lib/utils.js';
	import { addMark, changeMark, marks, removeMark, stoppedAt } from './marks.svelte.js';

	type Props = {
		/** what scrolls; it holds the text (.doc), and this */
		page: HTMLElement;
		/** a bookmark is in sight */
		marked?: boolean;
		/** those whose words are still in the text, in its order */
		order?: string[];
		/** what is read */
		of: string;
		/** begin where they stopped, not at a place that was asked for */
		goOn?: boolean;
		/** it did begin there */
		resumed?: boolean;
	};
	let {
		page,
		of,
		goOn = true,
		marked = $bindable(false),
		order = $bindable([]),
		resumed = $bindable(false)
	}: Props = $props();

	const doc = () => page.querySelector<HTMLElement>('.doc');

	// ---- letters and where they are
	let text = '';
	let nodes: { node: Text; start: number }[] = [];
	function index(root: HTMLElement) {
		nodes = [];
		text = '';
		const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
		for (let n = walk.nextNode(); n; n = walk.nextNode()) {
			nodes.push({ node: n as Text, start: text.length });
			text += (n as Text).data;
		}
	}
	/** The text and the letter in it at a place; `end`: rather the end of one than the next's start. */
	function spot(at: number, end: boolean): [Text, number] | null {
		let from = 0;
		let to = nodes.length - 1;
		if (to < 0) return null;
		while (from < to) {
			const mid = (from + to + 1) >> 1;
			if (end ? nodes[mid].start < at : nodes[mid].start <= at) from = mid;
			else to = mid - 1;
		}
		const { node, start } = nodes[from];
		return [node, Math.min(at - start, node.length)];
	}
	function rangeOf(start: number, end: number): Range | null {
		const a = spot(start, false);
		const b = spot(end, true);
		if (!a || !b) return null;
		const r = document.createRange();
		r.setStart(...a);
		r.setEnd(...b);
		return r;
	}
	/** How many letters stand before a place in the text. */
	function lettersTo(root: HTMLElement, node: Node, offset: number) {
		const r = document.createRange();
		r.setStart(root, 0);
		r.setEnd(node, offset);
		return r.toString().length;
	}

	// ---- painted
	let ranges: { id: string; start: number; end: number; range: Range }[] = [];
	/** the reader grows into place when it opens: what's measured then is smaller than it is */
	const scale = () => page.getBoundingClientRect().width / page.offsetWidth || 1;
	/** how far from the top of all of it */
	const topOf = (b: DOMRect) =>
		(b.top - page.getBoundingClientRect().top) / scale() + page.scrollTop;
	/** highlights something is written about: a sign beside the line */
	let noted = $state.raw<{ id: string; top: number; left: number }[]>([]);
	let flags = $state.raw<{ id: string; top: number; height: number; left: number }[]>([]);
	const canPaint = () => typeof Highlight === 'function' && 'highlights' in CSS;
	function paint() {
		const root = doc();
		if (!root) return;
		index(root);
		const found = marks.list
			.flatMap((m) => {
				const at = locate(text, m);
				const range = at && rangeOf(at.start, at.end);
				return range ? [{ m, ...at, range }] : [];
			})
			.sort((a, b) => a.start - b.start);
		order = found.map((f) => f.m.id);
		ranges = found
			.filter((f) => f.m.kind === 'HIGHLIGHT')
			.map(({ m, start, end, range }) => ({ id: m.id, start, end, range }));
		if (canPaint())
			for (const c of markers) {
				const of = found.filter((f) => f.m.kind === 'HIGHLIGHT' && f.m.color === c);
				if (of.length) CSS.highlights.set(`read-${c}`, new Highlight(...of.map((f) => f.range)));
				else CSS.highlights.delete(`read-${c}`);
			}
		const box = page.getBoundingClientRect();
		const at = root.getBoundingClientRect();
		const left = Math.max(2, (at.left - box.left) / scale() - 28);
		const right = Math.min(page.clientWidth - 24, (at.right - box.left) / scale() + 6);
		noted = found
			.filter((f) => f.m.note)
			.map(({ m, range }) => ({
				id: m.id,
				top: topOf(range.getClientRects()[0] ?? range.getBoundingClientRect()),
				left: right
			}));
		flags = found
			.filter((f) => f.m.kind === 'BOOKMARK')
			.map(({ m, range }) => {
				const el = [...root.children].find((c) => c.contains(range.startContainer)) ?? root;
				const b = el.getBoundingClientRect();
				return { id: m.id, top: topOf(b), height: b.height / scale(), left };
			});
		look();
	}
	function look() {
		const top = page.scrollTop;
		marked = flags.some((f) => f.top < top + page.clientHeight - 40 && f.top + f.height > top + 4);
	}
	// ---- where they are, to go on there another day
	// svelte-ignore state_referenced_locally
	const mine = of;
	let ready = false;
	/** the part at the top, and how far into it; null = the beginning, or read to the end */
	let at: { el: Element; into: number } | null = null;
	let moved = false;
	let soon: ReturnType<typeof setTimeout> | undefined;
	function follow() {
		look();
		const all = doc()?.children;
		if (!ready || !page.clientHeight || !all?.length) return;
		const rest = page.scrollHeight - page.clientHeight;
		if (page.scrollTop < 40 || page.scrollTop > rest - 40) at = null;
		else {
			const top = page.getBoundingClientRect().top;
			let from = 0;
			let to = all.length - 1;
			while (from < to) {
				const mid = (from + to) >> 1;
				if (all[mid].getBoundingClientRect().bottom > top) to = mid;
				else from = mid + 1;
			}
			const b = all[from].getBoundingClientRect();
			at = { el: all[from], into: Math.max(0, Math.min(1, (top - b.top) / (b.height || 1))) };
		}
		moved = true;
		clearTimeout(soon);
		soon = setTimeout(keep, 1000);
	}
	function keep() {
		clearTimeout(soon);
		if (!moved || marks.over) return;
		moved = false;
		if (!at) return stoppedAt(mine, null);
		const { el, into } = at;
		const start = nodes.find((n) => el.contains(n.node))?.start;
		const quote = el.textContent?.slice(0, 120);
		// a picture has no words to find it by: the place before it stays
		if (start !== undefined && quote) stoppedAt(mine, { start, quote, into });
	}
	/** Pictures that come later move the text: until something is done it's held there. */
	let hold = false;
	function goBack() {
		const place = marks.place;
		const root = doc();
		if (!place || !root) return false;
		const found = locate(text, { ...place, before: '' });
		const first = found && spot(found.start, false)?.[0];
		const el = first && [...root.children].find((c) => c.contains(first));
		if (!el) return false;
		const b = el.getBoundingClientRect();
		page.scrollTop = topOf(b) + (place.into * b.height) / scale();
		return true;
	}
	$effect(() => {
		if (!marks.loaded || marks.doc !== mine) return;
		untrack(() => {
			if (ready) return;
			paint();
			// not when they're somewhere already
			if (goOn && page.scrollTop < 1 && goBack()) hold = resumed = true;
			ready = true;
		});
	});

	let frame = 0;
	const later = () =>
		(frame ||= requestAnimationFrame(() => ((frame = 0), paint(), hold && goBack())));
	$effect(() => {
		void marks.list.map((m) => [m.id, m.color, m.note]);
		untrack(paint);
	});
	onMount(() => {
		const root = doc();
		if (!root) return;
		// another size of the text or the window; code that is coloured or run
		const size = new ResizeObserver(later);
		size.observe(root);
		size.observe(page);
		const change = new MutationObserver(later);
		change.observe(root, { childList: true, subtree: true, characterData: true });
		page.addEventListener('scroll', follow, { passive: true });
		const free = () => (hold = false);
		const acts = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
		for (const a of acts) window.addEventListener(a, free, { capture: true, passive: true });
		const hidden = () => document.hidden && keep();
		document.addEventListener('visibilitychange', hidden);
		window.addEventListener('pagehide', keep);
		return () => {
			size.disconnect();
			change.disconnect();
			page.removeEventListener('scroll', follow);
			for (const a of acts) window.removeEventListener(a, free, { capture: true });
			document.removeEventListener('visibilitychange', hidden);
			window.removeEventListener('pagehide', keep);
			keep();
			resumed = false;
			cancelAnimationFrame(frame);
			if (canPaint()) for (const c of markers) CSS.highlights.delete(`read-${c}`);
		};
	});

	// ---- the bar over chosen words, or over coloured ones that were clicked
	type Bar = { x: number; y: number; below: boolean; id?: string; start: number; end: number };
	let bar = $state.raw<Bar | null>(null);
	let wide = $state(0);
	/** what's being written about it; null = nothing is */
	let writing = $state<string | null>(null);
	const current = $derived<Mark | undefined>(marks.list.find((m) => m.id === bar?.id));
	function over(range: Range, more: Pick<Bar, 'id' | 'start' | 'end'>, write = false) {
		const box = page.getBoundingClientRect();
		const rects = [...range.getClientRects()].filter((r) => r.width);
		const first = rects[0] ?? range.getBoundingClientRect();
		const last = rects.at(-1) ?? first;
		// with a note it needs more room above
		const tall = write || !!marks.list.find((m) => m.id === more.id)?.note;
		const below = first.top - box.top < (tall ? 240 : 64);
		bar = {
			x: (below ? last : first).left - box.left + (below ? last : first).width / 2,
			y: (below ? last.bottom + 8 : first.top - 8) - box.top + page.scrollTop,
			below,
			...more
		};
	}
	const x = $derived(
		bar ? Math.max(wide / 2 + 8, Math.min(page.clientWidth - wide / 2 - 8, bar.x)) : 0
	);
	function chosen(): { start: number; end: number; range: Range } | null {
		const root = doc();
		const sel = getSelection();
		if (!root || !sel?.rangeCount || sel.isCollapsed) return null;
		const range = sel.getRangeAt(0);
		if (!range.intersectsNode(root) || !page.contains(range.commonAncestorContainer)) return null;
		index(root);
		let start = root.contains(range.startContainer)
			? lettersTo(root, range.startContainer, range.startOffset)
			: 0;
		let end = root.contains(range.endContainer)
			? lettersTo(root, range.endContainer, range.endOffset)
			: text.length;
		while (start < end && /\s/.test(text[start])) start++;
		while (end > start && /\s/.test(text[end - 1])) end--;
		return end > start ? { start, end, range } : null;
	}
	function onselect() {
		if (writing !== null) return;
		const at = chosen();
		if (at) over(at.range, { start: at.start, end: at.end });
		else if (bar && !bar.id) bar = null;
	}
	function pointed(e: MouseEvent) {
		if (e.target instanceof Element && e.target.closest('[data-marks-bar], [data-noted]')) return;
		if (chosen()) return;
		keepNote();
		bar = null;
		if (e.target instanceof Element && e.target.closest('a, button, input')) return;
		const hit = ranges.findLast(({ range }) =>
			[...range.getClientRects()].some(
				(r) =>
					e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
			)
		);
		if (hit) over(hit.range, hit);
	}
	$effect(() => {
		// after the choice is made; on a phone it's only changed by its handles
		let timer: ReturnType<typeof setTimeout>;
		const soon = () => {
			clearTimeout(timer);
			timer = setTimeout(onselect, 120);
		};
		let down = false;
		const pressed = () => (down = true);
		const released = () => {
			down = false;
			soon();
		};
		const changed = () => down || soon();
		page.addEventListener('pointerdown', pressed);
		document.addEventListener('pointerup', released);
		document.addEventListener('pointercancel', released);
		document.addEventListener('selectionchange', changed);
		page.addEventListener('click', pointed);
		return () => {
			clearTimeout(timer);
			page.removeEventListener('pointerdown', pressed);
			document.removeEventListener('pointerup', released);
			document.removeEventListener('pointercancel', released);
			document.removeEventListener('selectionchange', changed);
			page.removeEventListener('click', pointed);
		};
	});

	function colour(c: Marker) {
		if (!bar) return;
		if (bar.id) changeMark(bar.id, { color: c });
		else mark(bar, c);
		done();
	}
	const LONGEST = 5000;
	function mark({ start, end }: { start: number; end: number }, color: Marker) {
		if (end - start > LONGEST) return void toast.error('That’s too long to highlight at once.');
		const inside = ranges.filter((r) => r.start >= start && r.end <= end).map((r) => r.id);
		const notes = inside.flatMap((id) => marks.list.find((m) => m.id === id)?.note || []);
		// one over smaller ones takes their place, with what was written about them
		for (const id of inside) void removeMark(id, true);
		return addMark({
			note: notes.join('\n\n').slice(0, 2000),
			kind: 'HIGHLIGHT',
			start,
			quote: text.slice(start, end),
			before: text.slice(Math.max(0, start - BEFORE), start),
			color
		});
	}
	/** Opens the note of a highlight; words that have none yet get one. */
	function write() {
		if (!bar) return;
		const id = bar.id ?? mark(bar, 'yellow');
		if (!id) return done();
		getSelection()?.removeAllRanges();
		const range = rangeOf(bar.start, bar.end);
		if (range) over(range, { id, start: bar.start, end: bar.end }, true);
		writing = marks.list.find((m) => m.id === id)?.note ?? '';
	}
	function keepNote() {
		if (writing === null) return;
		if (bar?.id) changeMark(bar.id, { note: writing.trim() });
		writing = null;
	}
	function focused(el: HTMLElement) {
		el.focus({ preventScroll: true });
		el.closest('[data-marks-bar]')?.scrollIntoView({ block: 'nearest' });
	}
	function openNoted(id: string) {
		keepNote();
		const hit = ranges.find((r) => r.id === id);
		if (hit) over(hit.range, hit);
	}
	function done() {
		keepNote();
		bar = null;
		getSelection()?.removeAllRanges();
		page.focus({ preventScroll: true });
	}
	/** The chosen words stay chosen while a button is pressed; what's written in needs the focus. */
	function holdFocus(e: Event) {
		if (!(e.target instanceof HTMLTextAreaElement)) e.preventDefault();
	}
	async function copy() {
		if (!current) return;
		await navigator.clipboard.writeText(current.quote);
		toast.success('Copied');
		done();
	}

	// ---- for the buttons and keys of the reader
	/** H: the chosen words in the first colour. */
	export function highlight() {
		const at = chosen();
		if (!at) return false;
		mark(at, 'yellow');
		done();
		return true;
	}
	/** How much of the text is above the page, and how much on it, from 0 to 1. */
	export function passed() {
		const all = doc()?.children;
		if (!ready || !page.clientHeight || !all?.length || !text) return null;
		const box = page.getBoundingClientRect();
		// letters above a line: whole parts, and some of the one it goes through
		const above = (y: number) => {
			let from = 0;
			let to = all.length - 1;
			while (from < to) {
				const mid = (from + to) >> 1;
				if (all[mid].getBoundingClientRect().bottom > y) to = mid;
				else from = mid + 1;
			}
			const el = all[from];
			const b = el.getBoundingClientRect();
			const start = nodes.find((n) => el.contains(n.node))?.start;
			if (start === undefined) return null;
			const into = Math.max(0, Math.min(1, (y - b.top) / (b.height || 1)));
			return (start + into * (el.textContent?.length ?? 0)) / text.length;
		};
		const top = above(box.top);
		const end = above(box.bottom);
		return top === null || end === null ? null : { top, screen: Math.max(0, end - top) };
	}
	/** Esc closes the bar first. */
	export function close() {
		if (!bar) return false;
		done();
		return true;
	}
	/** A bookmark at the first part in sight, or the one that's in sight off again. */
	export function bookmark() {
		const root = doc();
		if (!root) return;
		const top = page.scrollTop;
		const seen = flags.find(
			(f) => f.top < top + page.clientHeight - 40 && f.top + f.height > top + 4
		);
		if (seen) return void removeMark(seen.id);
		const box = page.getBoundingClientRect();
		const all = [...root.children].filter((c) => c.textContent?.trim());
		const part =
			all.find((c) => {
				const t = c.getBoundingClientRect().top;
				return t >= box.top - 4 && t < box.bottom - 80;
			}) ?? all.findLast((c) => c.getBoundingClientRect().top < box.top);
		if (!part) return;
		index(root);
		const words = part.textContent ?? '';
		const lead = words.length - words.trimStart().length;
		const start = lettersTo(root, part, 0) + lead;
		addMark({
			note: '',
			kind: 'BOOKMARK',
			start,
			quote: text.slice(start, start + Math.min(120, words.trim().length)).trimEnd(),
			before: text.slice(Math.max(0, start - BEFORE), start),
			color: ''
		});
	}
	/** To a mark, from the list. */
	export function show(id: string) {
		const m = marks.list.find((x) => x.id === id);
		const at = m && locate(text, m);
		const range = at && rangeOf(at.start, at.end);
		if (!range) return;
		page.scrollTo({
			top: topOf(range.getBoundingClientRect()) - 96,
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
	}
</script>

{#each flags as f (f.id)}
	<span
		data-flag
		class="pointer-events-none absolute text-primary"
		style:top="{f.top + 3}px"
		style:left="{f.left}px"
		aria-hidden="true"
	>
		<Bookmark class="size-4.5 fill-current max-sm:size-4" />
	</span>
{/each}

{#each noted as n (n.id)}
	<button
		type="button"
		data-noted
		class="absolute grid size-6 place-items-center rounded-md text-primary outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
		style:top="{n.top}px"
		style:left="{n.left}px"
		aria-label="Your note"
		title={marks.list.find((m) => m.id === n.id)?.note}
		onclick={() => openNoted(n.id)}
	>
		<NotebookPen class="size-4" />
	</button>
{/each}

{#if bar}
	<div
		bind:clientWidth={wide}
		data-marks-bar
		role="toolbar"
		aria-label="Highlight"
		tabindex="-1"
		class={cn(
			'absolute z-20 w-max max-w-[min(20rem,calc(100%-1rem))] -translate-x-1/2 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg',
			!bar.below && '-translate-y-full'
		)}
		style:left="{x}px"
		style:top="{bar.y}px"
		onpointerdown={holdFocus}
		onmousedown={holdFocus}
	>
		<div class="flex items-center gap-0.5">
			{#each markers as c (c)}
				<button
					type="button"
					class="grid size-9 place-items-center rounded-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
					aria-label="{MARKERS[c]}{current?.color === c ? ', chosen' : ''}"
					title={MARKERS[c]}
					onclick={() => colour(c)}
				>
					<span
						class={cn(
							'size-5 rounded-full',
							current?.color === c && 'ring-2 ring-foreground ring-offset-2 ring-offset-popover'
						)}
						style="background: var(--marker-{c})"
					></span>
				</button>
			{/each}
			<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
			<Button variant="ghost" size="icon" aria-label="Write a note" title="Note" onclick={write}>
				<NotebookPen />
			</Button>
			{#if current}
				<Button variant="ghost" size="icon" aria-label="Copy the words" title="Copy" onclick={copy}>
					<Copy />
				</Button>
				<Button
					variant="ghost"
					size="icon"
					aria-label="Remove the highlight"
					title="Remove"
					onclick={() => {
						if (current) void removeMark(current.id);
						done();
					}}
				>
					<Trash2 />
				</Button>
			{/if}
		</div>
		{#if writing !== null}
			<div class="grid w-76 max-w-full gap-2 p-1.5">
				<Textarea
					bind:value={writing}
					{@attach focused}
					aria-label="Your note"
					placeholder="What do you think about it?"
					maxlength={2000}
					class="max-h-48 min-h-20 text-sm leading-6"
					onblur={() => writing !== null && bar?.id && changeMark(bar.id, { note: writing.trim() })}
				/>
				<Button size="sm" class="justify-self-end" onclick={done}>Done</Button>
			</div>
		{:else if current?.note}
			<button
				type="button"
				class="block max-h-48 w-76 max-w-full overflow-y-auto rounded-lg px-2.5 py-2 text-left text-sm leading-6 wrap-anywhere whitespace-pre-wrap outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
				title="Change the note"
				onclick={write}
			>
				{current.note}
			</button>
		{/if}
	</div>
{/if}
