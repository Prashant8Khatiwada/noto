<script lang="ts">
	// Writing a roadmap: a list where Tab goes one level in. Stages, topics in them,
	// steps of those. Each line can carry an explanation with links.
	import { tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import IndentDecrease from '@lucide/svelte/icons/indent-decrease';
	import IndentIncrease from '@lucide/svelte/icons/indent-increase';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { blockEnd, everyNode, fit, MAX_LEVEL, parseOutline } from '#lib/outline.js';
	import type { OwnRoadmap } from '#lib/server/repositories/roadmaps.js';
	import { cn } from '#lib/utils.js';
	import RoadLine from './RoadLine.svelte';

	type Props = {
		/** the one being edited; without it, a new one */
		road?: OwnRoadmap;
		/** where a new one can be shown */
		projects?: { id: string; title: string }[];
		projectId?: string;
		error?: string;
	};
	let { road, projects = [], projectId = '', error }: Props = $props();

	type Row = { key: string; id?: string; level: number; title: string; note: string };
	let n = 0;
	const blank = (level = 0, title = ''): Row => ({ key: `new-${n++}`, level, title, note: '' });
	function start(): Row[] {
		if (!road) return [blank()];
		const level: Record<string, number> = {};
		return everyNode(road.stages).map((l) => {
			level[l.id] = l.parentId ? level[l.parentId] + 1 : 0;
			return { key: l.id, id: l.id, level: level[l.id], title: l.title, note: l.note };
		});
	}
	// the page makes a new editor for another roadmap, so what it starts with is enough
	const first = start();
	let rows = $state<Row[]>(first);
	// svelte-ignore state_referenced_locally
	let title = $state(road?.title ?? '');
	// svelte-ignore state_referenced_locally
	let description = $state(road?.description ?? '');
	// svelte-ignore state_referenced_locally
	let threadId = $state(projectId);

	const written = $derived(fit(rows.filter((r) => r.title.trim())));
	const payload = $derived(
		JSON.stringify({
			title,
			description,
			threadId: road ? '' : threadId,
			version: road?.updatedAt.toISOString() ?? '',
			lines: written.map(({ id, level, title, note }) => ({ id, level, title, note }))
		})
	);
	const stages = $derived(written.filter((r) => !r.level));
	const preview = $derived(
		stages.map((s, i) => ({
			id: s.key,
			body: s.title,
			day: null,
			done: road?.stages.find((x) => x.id === s.id)?.done ?? false,
			steps: [],
			place: i,
			closed: null
		}))
	);
	const numbers = $derived.by(() => {
		let at = 0;
		return rows.map((r) => (r.level ? 0 : ++at));
	});

	// ---- leaving with something unsaved
	// svelte-ignore state_referenced_locally
	const untouched = payload;
	let leaving = false;
	beforeNavigate(({ cancel, to, willUnload }) => {
		if (leaving || payload === untouched) return;
		cancel(); // when the tab closes, the browser asks by itself
		if (willUnload || !to) return;
		void confirm({
			title: 'Leave without saving?',
			description: 'What you wrote here is lost.',
			confirmLabel: 'Leave',
			destructive: true
		}).then((yes) => {
			if (!yes) return;
			leaving = true;
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- where they were going
			void goto(to.url);
		});
	});
	$effect(() => {
		if (error) leaving = false;
	});

	// ---- the list
	let list = $state<HTMLOListElement>();
	let noting = $state<string | null>(null);

	async function focus(at: number, caret?: number) {
		await tick();
		const el = list?.querySelectorAll<HTMLInputElement>('input[data-line]')[at];
		el?.focus();
		if (el && caret !== undefined) el.setSelectionRange(caret, caret);
	}
	/** Opens what a line explains, with the cursor in it. */
	async function explain(key: string) {
		noting = key;
		await tick();
		list?.querySelector('textarea')?.focus();
	}
	/** A line and what's under it, one level in or out. False if it can't. */
	function shift(at: number, by: 1 | -1): boolean {
		const end = blockEnd(rows, at);
		const block = rows.slice(at, end);
		const allowed =
			by < 0
				? rows[at].level > 0
				: at > 0 && rows[at].level <= rows[at - 1].level && block.every((r) => r.level < MAX_LEVEL);
		if (!allowed) return false;
		for (const r of block) r.level += by;
		return true;
	}
	/** Moves a line, with what's under it, past the one above or below it. */
	function move(at: number, by: 1 | -1) {
		const end = blockEnd(rows, at);
		if (by < 0 ? at === 0 : end >= rows.length) return;
		const to = by < 0 ? at - 1 : blockEnd(rows, end) - (end - at);
		place(at, end, by < 0 ? before(at) : to);
	}
	/** Where the neighbour above starts: the last line at this level or higher. */
	function before(at: number) {
		let i = at - 1;
		while (i > 0 && rows[i].level > rows[at].level) i--;
		return i;
	}
	function place(at: number, end: number, to: number) {
		const block = rows.splice(at, end - at);
		rows.splice(to, 0, ...block);
		rows = fit(rows);
	}
	function drop(at: number) {
		rows.splice(at, 1);
		rows = fit(rows.length ? rows : [blank()]);
		void focus(Math.max(0, at - 1), 999);
	}
	function addAfter(at: number, level: number, title = '') {
		rows.splice(at + 1, 0, blank(level, title));
		void focus(at + 1, 0);
	}

	function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }, i: number) {
		if (e.isComposing) return;
		const { selectionStart: from, selectionEnd: to, value } = e.currentTarget;
		const r = rows[i];
		const vertical = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
		if (e.key === 'Enter' && e.shiftKey) {
			e.preventDefault();
			void explain(r.key);
		} else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
			e.preventDefault();
			if (!value.trim()) {
				// an empty line steps out, as in any list
				shift(i, -1);
				return;
			}
			r.title = value.slice(0, from ?? value.length);
			addAfter(i, r.level, value.slice(to ?? value.length));
		} else if (e.key === 'Tab' && !e.altKey && !e.metaKey && !e.ctrlKey) {
			// where a level isn't possible, Tab moves on as usual, so nobody gets stuck
			if (shift(i, e.shiftKey ? -1 : 1)) e.preventDefault();
		} else if (e.key === 'Backspace' && from === 0 && to === 0) {
			if (r.level) {
				e.preventDefault();
				shift(i, -1);
			} else if (!value && !r.note && rows.length > 1) {
				e.preventDefault();
				drop(i);
			}
		} else if (vertical && e.altKey) {
			e.preventDefault();
			move(i, vertical);
			void focus(rows.findIndex((x) => x.key === r.key));
		} else if (vertical && rows[i + vertical]) {
			e.preventDefault();
			void focus(i + vertical, from ?? 0);
		}
	}
	/** Several lines at once: a list from a chat, a site or a document. */
	function onpaste(e: ClipboardEvent, i: number) {
		const text = e.clipboardData?.getData('text/plain') ?? '';
		if (!text.trim().includes('\n')) return;
		const lines = parseOutline(text);
		if (!lines.length) return;
		e.preventDefault();
		// as deep as the line it's pasted on, if all its levels still fit there
		const deepest = Math.max(...lines.map((l) => l.level));
		const base = Math.min(rows[i].level, MAX_LEVEL - deepest);
		const added = lines.map((l) => ({ ...blank(base + l.level, l.title) }));
		const empty = !rows[i].title.trim();
		rows.splice(empty ? i : i + 1, empty ? 1 : 0, ...added);
		rows = fit(rows);
		void focus(i + added.length - (empty ? 1 : 0), 999);
	}

	let held = $state<string | null>(null);
	/** Hold the grip and pull: the line changes places as it passes the others. */
	function grab(e: PointerEvent, key: string) {
		if (e.button !== 0) return;
		e.preventDefault();
		held = key;
		const stop = new AbortController();
		const onmove = (m: PointerEvent) => {
			const at = rows.findIndex((r) => r.key === key);
			const end = blockEnd(rows, at);
			const boxes = [...(list?.children ?? [])].map((el) => el.getBoundingClientRect());
			const to = boxes.findIndex((b) => m.clientY >= b.top && m.clientY <= b.bottom);
			if (to < 0 || (to >= at && to < end)) return;
			const middle = (boxes[to].top + boxes[to].bottom) / 2;
			if (to < at && m.clientY < middle) place(at, end, to);
			else if (to >= end && m.clientY > middle) place(at, end, to - (end - at) + 1);
		};
		const letGo = () => {
			stop.abort();
			held = null;
		};
		window.addEventListener('pointermove', onmove, { signal: stop.signal });
		window.addEventListener('pointerup', letGo, { signal: stop.signal });
		window.addEventListener('pointercancel', letGo, { signal: stop.signal });
	}
	const indent = ['pl-0', 'pl-9', 'pl-18'];
</script>

<Form
	action="?/save"
	class="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]"
	onsubmit={() => (leaving = true)}
>
	<input type="hidden" name="data" value={payload} />

	<Section title="Stages" count={stages.length}>
		{#snippet action()}
			<span class="text-sm text-muted-foreground max-sm:hidden">
				Enter for a new line, Tab to put it under the one above
			</span>
		{/snippet}
		<ol bind:this={list}>
			{#each rows as r, i (r.key)}
				<li
					animate:flip={{ duration: 140 }}
					class={cn(
						'rounded-lg transition-colors',
						indent[r.level],
						held === r.key && 'bg-secondary'
					)}
				>
					<div
						class="group/row flex items-center gap-2 rounded-lg pr-1 transition-colors focus-within:bg-card hover:bg-card max-sm:flex-wrap"
					>
						<!-- Alt with the arrow keys does the same -->
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<span
							class="cursor-grab touch-none p-1 text-muted-foreground/60 hover:text-foreground active:cursor-grabbing"
							onpointerdown={(e) => grab(e, r.key)}
							title="Drag to move"
						>
							<GripVertical class="size-4" />
						</span>
						{#if r.level === 0}
							<span class="w-5 text-right font-hand text-lg leading-none text-muted-foreground">
								{numbers[i]}
							</span>
						{:else}
							<span class="grid w-3 place-items-center" aria-hidden="true">
								<span
									class={cn(
										'size-1.5 rounded-full',
										r.level === 1 ? 'bg-muted-foreground/70' : 'border border-muted-foreground/70'
									)}
								></span>
							</span>
						{/if}
						<input
							data-line
							bind:value={r.title}
							maxlength={200}
							autocomplete="off"
							aria-label={['Stage', 'Topic', 'Step'][r.level]}
							placeholder={i
								? ['Next stage', 'A topic in it', 'A step or exercise'][r.level]
								: 'What comes first?'}
							class={cn(
								'min-w-0 flex-1 bg-transparent py-2 leading-6 outline-none placeholder:font-normal placeholder:text-muted-foreground/60',
								['text-base font-medium', 'text-[15px]', 'text-sm text-muted-foreground'][r.level]
							)}
							onkeydown={(e) => onkeydown(e, i)}
							onpaste={(e) => onpaste(e, i)}
						/>
						<span
							class="flex shrink-0 text-muted-foreground opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 max-sm:hidden max-sm:w-full max-sm:justify-end max-sm:group-focus-within/row:flex pointer-coarse:opacity-100"
						>
							<!-- not in the way of Tab: every one of these has a key -->
							{#each [{ icon: IndentDecrease, label: 'One level out', run: () => shift(i, -1), touch: true }, { icon: IndentIncrease, label: 'Put under the line above', run: () => shift(i, 1), touch: true }, { icon: ArrowUp, label: 'Move up', run: () => move(i, -1), touch: false }, { icon: ArrowDown, label: 'Move down', run: () => move(i, 1), touch: false }, { icon: NotebookPen, label: 'Explain it, add links', run: () => (noting === r.key ? (noting = null) : void explain(r.key)), touch: true }, { icon: X, label: 'Remove', run: () => drop(i), touch: true }] as b (b.label)}
								<Button
									variant="ghost"
									size="icon-sm"
									tabindex={-1}
									class={cn(!b.touch && 'pointer-coarse:hidden')}
									aria-label="{b.label}: {r.title || 'empty line'}"
									title={b.label}
									onclick={b.run}
								>
									<b.icon />
								</Button>
							{/each}
						</span>
					</div>
					{#if noting === r.key}
						<div class="pt-1 pr-1 pb-3 pl-9">
							<Textarea
								bind:value={r.note}
								maxlength={3000}
								class="min-h-20"
								aria-label="About {r.title || 'this line'}"
								placeholder="What it is and why it matters. Paste links to read, watch or solve."
								onkeydown={(e: KeyboardEvent) => {
									if (e.key !== 'Escape') return;
									e.preventDefault();
									noting = null;
									void focus(i, 999);
								}}
							/>
						</div>
					{:else if r.note.trim()}
						<button
							type="button"
							onclick={() => explain(r.key)}
							class="block w-full truncate rounded-sm pr-1 pb-2 pl-9 text-left text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
						>
							{r.note.trim().split('\n')[0]}
						</button>
					{/if}
				</li>
			{/each}
		</ol>
		<Button
			variant="ghost"
			class="mt-2 text-muted-foreground"
			onclick={() => addAfter(rows.length - 1, 0)}
		>
			<Plus /> Add a stage
		</Button>
	</Section>

	<div class="grid gap-6 rounded-2xl border bg-card p-6 max-lg:order-first lg:sticky lg:top-22">
		<Field label="Name">
			<Input
				bind:value={title}
				maxlength={120}
				autocomplete="off"
				placeholder="e.g. Learn backend development"
			/>
		</Field>
		<Field label="What it’s for" hint="optional">
			<Textarea
				bind:value={description}
				maxlength={2000}
				rows={2}
				placeholder="Where it leads, and for whom"
			/>
		</Field>
		{#if !road && projects.length}
			<div class="grid gap-1.5">
				<span class="text-sm font-medium">
					Show in a project <span class="font-normal text-muted-foreground">(optional)</span>
				</span>
				<Picker
					label="Show in a project"
					bind:value={threadId}
					options={[
						{ value: '', label: 'No, it stands on its own' },
						...projects.map((p) => ({ value: p.id, label: p.title }))
					]}
				/>
			</div>
		{/if}
		{#if stages.length > 1}<RoadLine stops={preview} />{/if}
		{#if error}<p class="text-sm text-destructive" role="alert">{error}</p>{/if}
		<div class="grid gap-2">
			<SubmitButton>Save the roadmap</SubmitButton>
			{#if road}
				<Button variant="ghost" href={resolve('/(app)/roadmap/[id]', { id: road.id })}>
					Cancel
				</Button>
			{/if}
		</div>
		<p class="text-sm leading-6 text-muted-foreground">
			Have a list already? Paste it into a line: headings, bullets and indents become stages, topics
			and steps.
		</p>
	</div>
</Form>
