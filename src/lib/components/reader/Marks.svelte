<script lang="ts">
	// The marks on the text itself: words are chosen and get a colour, a click on coloured words
	// changes or removes it, and bookmarks hang in the margin. The colours are painted by the
	// browser over the text (CSS highlights), so the text itself isn't touched.
	import { onMount, untrack } from 'svelte';
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import Copy from '@lucide/svelte/icons/copy';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { BEFORE, locate, MARKERS, markers, type Mark, type Marker } from '#lib/marks.js';
	import { cn } from '#lib/utils.js';
	import { addMark, marks, recolour, removeMark } from './marks.svelte.js';

	type Props = {
		/** what scrolls; it holds the text (.doc), and this */
		page: HTMLElement;
		/** a bookmark is in sight */
		marked?: boolean;
		/** those whose words are still in the text, in its order */
		order?: string[];
	};
	let { page, marked = $bindable(false), order = $bindable([]) }: Props = $props();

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
		const left = Math.max(2, root.getBoundingClientRect().left - box.left - 28);
		flags = found
			.filter((f) => f.m.kind === 'BOOKMARK')
			.map(({ m, range }) => {
				const el = [...root.children].find((c) => c.contains(range.startContainer)) ?? root;
				const b = el.getBoundingClientRect();
				return { id: m.id, top: b.top - box.top + page.scrollTop, height: b.height, left };
			});
		look();
	}
	function look() {
		const top = page.scrollTop;
		marked = flags.some((f) => f.top < top + page.clientHeight - 40 && f.top + f.height > top + 4);
	}
	let frame = 0;
	const later = () => (frame ||= requestAnimationFrame(() => ((frame = 0), paint())));
	$effect(() => {
		void marks.list.map((m) => [m.id, m.color]);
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
		page.addEventListener('scroll', look, { passive: true });
		return () => {
			size.disconnect();
			change.disconnect();
			page.removeEventListener('scroll', look);
			cancelAnimationFrame(frame);
			if (canPaint()) for (const c of markers) CSS.highlights.delete(`read-${c}`);
		};
	});

	// ---- the bar over chosen words, or over coloured ones that were clicked
	type Bar = { x: number; y: number; below: boolean; id?: string; start: number; end: number };
	let bar = $state.raw<Bar | null>(null);
	let wide = $state(0);
	const current = $derived<Mark | undefined>(marks.list.find((m) => m.id === bar?.id));
	function over(range: Range, more: Pick<Bar, 'id' | 'start' | 'end'>) {
		const box = page.getBoundingClientRect();
		const rects = [...range.getClientRects()].filter((r) => r.width);
		const first = rects[0] ?? range.getBoundingClientRect();
		const last = rects.at(-1) ?? first;
		const below = first.top - box.top < 64;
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
		const at = chosen();
		if (at) over(at.range, { start: at.start, end: at.end });
		else if (bar && !bar.id) bar = null;
	}
	function pointed(e: MouseEvent) {
		if (e.target instanceof Element && e.target.closest('[data-marks-bar], [data-flag]')) return;
		if (chosen()) return;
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
		if (bar.id) void recolour(bar.id, c);
		else mark(bar, c);
		done();
	}
	const LONGEST = 5000;
	function mark({ start, end }: { start: number; end: number }, color: Marker) {
		if (end - start > LONGEST) return void toast.error('That’s too long to highlight at once.');
		// one over smaller ones takes their place
		for (const r of ranges) if (r.start >= start && r.end <= end) void removeMark(r.id);
		void addMark({
			kind: 'HIGHLIGHT',
			start,
			quote: text.slice(start, end),
			before: text.slice(Math.max(0, start - BEFORE), start),
			color
		});
	}
	function done() {
		bar = null;
		getSelection()?.removeAllRanges();
		page.focus({ preventScroll: true });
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
		void addMark({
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
			top:
				range.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 96,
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

{#if bar}
	<div
		bind:clientWidth={wide}
		data-marks-bar
		role="toolbar"
		aria-label="Highlight"
		tabindex="-1"
		class={cn(
			'absolute z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg',
			!bar.below && '-translate-y-full'
		)}
		style:left="{x}px"
		style:top="{bar.y}px"
		onpointerdown={(e) => e.preventDefault()}
		onmousedown={(e) => e.preventDefault()}
	>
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
		{#if current}
			<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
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
{/if}
