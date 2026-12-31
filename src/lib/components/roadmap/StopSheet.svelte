<script lang="ts">
	// The page of one stop, while the road is being drawn: how it looks on the road,
	// a page to write anything on, and the things in it.
	import { tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Image from '@lucide/svelte/icons/image';
	import IndentDecrease from '@lucide/svelte/icons/indent-decrease';
	import IndentIncrease from '@lucide/svelte/icons/indent-increase';
	import Link from '@lucide/svelte/icons/link';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Plus from '@lucide/svelte/icons/plus';
	import Split from '@lucide/svelte/icons/split';
	import SquareCheck from '@lucide/svelte/icons/square-check';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import RichText from '#lib/components/editor/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import TextEditor from '#lib/components/items/TextEditor.svelte';
	import type { RichTextApi } from '#lib/editor/types.js';
	import { blockEnd, type NodeKind } from '#lib/outline.js';
	import {
		draftOf,
		drawIcon,
		hostOf,
		newPart,
		toUrl,
		type DraftStop,
		type Part
	} from '#lib/road-draft.js';
	import { isRoadIcon, ROAD_ICONS } from '#lib/road-icons.js';
	import { cn } from '#lib/utils.js';
	import { attach, pasteOnPage } from './attach.js';
	import QuizEditor from '#lib/components/quiz/QuizEditor.svelte';
	import RoadIcon from './RoadIcon.svelte';

	type Props = {
		stop: DraftStop;
		number: number;
		count: number;
		onmove: (by: 1 | -1) => void;
		onremove: () => void;
		/** let an AI write its quiz */
		onmake: () => void;
		/** a step to go to: the cursor is put in it */
		part?: string | null;
	};
	let {
		stop = $bindable(),
		number,
		count,
		onmove,
		onremove,
		onmake,
		part = $bindable(null)
	}: Props = $props();

	let page = $state<RichTextApi>();
	let files = $state<HTMLInputElement>();
	let uploading = $state(0);
	let choosing = $state(false);

	// ---- the things in it
	const looks: Record<NodeKind, { icon: typeof Link; label: string; ask: string }> = {
		STEP: { icon: SquareCheck, label: 'Step', ask: 'Something to do here' },
		LINK: { icon: Link, label: 'Link', ask: 'What to call it' },
		QUESTION: { icon: CircleQuestionMark, label: 'Question', ask: 'What do you want to find out?' },
		CHOICE: { icon: Split, label: 'Pick one', ask: 'Pick one of these' }
	};
	let list = $state<HTMLUListElement>();
	/** the ones whose link or note is open though it's still empty */
	let open = $state<Record<string, 'url' | 'note' | undefined>>({});

	async function focus(part: Part | undefined, field = 'title', all = false) {
		await tick();
		const at = `[data-part="${part?.key}"] [data-${field}]`;
		const el = list?.querySelector<HTMLInputElement>(
			field === 'note' ? `${at} [role=textbox]` : at
		);
		el?.focus();
		if (el && field === 'title') el.setSelectionRange(all ? 0 : el.value.length, el.value.length);
	}
	$effect(() => {
		const wanted = part && stop.parts.find((p) => p.key === part);
		if (!wanted) return;
		part = null;
		void focus(wanted).then(() =>
			list
				?.querySelector(`[data-part="${wanted.key}"]`)
				?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
		);
	});
	function add(kind: NodeKind) {
		stop.parts.push(newPart({ kind }));
		const part = stop.parts[stop.parts.length - 1];
		if (kind === 'CHOICE') stop.parts.push(newPart({ level: 2 }), newPart({ level: 2 }));
		void focus(part, kind === 'LINK' ? 'url' : 'title');
	}
	function reveal(p: Part, field: 'url' | 'note') {
		open[p.key] = field;
		void focus(p, field);
	}
	/** What a line may go under: a to-do or a choice, not a link or a question. */
	const holds = (at: number) => {
		let i = at - 1;
		while (i >= 0 && stop.parts[i].level === 2) i--;
		return i >= 0 && ['STEP', 'CHOICE'].includes(stop.parts[i].kind);
	};
	const canShift = (at: number, to: 1 | 2) => {
		const p = stop.parts[at];
		if (p.level === to) return false;
		return to === 1 || (p.kind === 'STEP' && holds(at) && blockEnd(stop.parts, at) === at + 1);
	};
	function drop(at: number) {
		const gone = stop.parts[at];
		// what was in it stays, on its own
		if (gone.level === 1)
			for (const p of stop.parts.slice(at + 1, blockEnd(stop.parts, at))) p.level = 1;
		stop.parts.splice(at, 1);
		void focus(stop.parts[Math.max(0, at - 1)]);
	}
	function move(at: number, by: 1 | -1) {
		const { parts } = stop;
		const p = parts[at];
		const end = blockEnd(parts, at);
		let to = at - 1;
		if (by < 0) {
			while (to > 0 && parts[to].level > p.level) to--;
			// an option stays in its choice
			if (to < 0 || parts[to].level < p.level) return;
		} else {
			if (end >= parts.length || parts[end].level < p.level) return;
			to = blockEnd(parts, end) - (end - at);
		}
		const block = parts.splice(at, end - at);
		parts.splice(to, 0, ...block);
		void focus(p);
	}
	function onkeydown(e: KeyboardEvent & { currentTarget: HTMLInputElement }, i: number) {
		if (e.isComposing) return;
		const p = stop.parts[i];
		const vertical = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
		if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
			e.preventDefault();
			if (!p.title.trim() && !p.url) {
				if (canShift(i, 1)) p.level = 1;
				return;
			}
			const inside = p.level === 2 || p.kind === 'CHOICE';
			const next = newPart({ level: inside ? 2 : 1, kind: inside ? 'STEP' : p.kind });
			stop.parts.splice(p.level === 1 && !inside ? blockEnd(stop.parts, i) : i + 1, 0, next);
			void focus(next, next.kind === 'LINK' ? 'url' : 'title');
		} else if (e.key === 'Tab' && !e.altKey && !e.metaKey && !e.ctrlKey) {
			// where a level isn't possible, Tab moves on as usual, so nobody gets stuck
			const to = e.shiftKey ? 1 : 2;
			if (!canShift(i, to)) return;
			e.preventDefault();
			p.level = to;
		} else if (e.key === 'Backspace' && !p.title && !p.url && !p.note) {
			e.preventDefault();
			drop(i);
		} else if (vertical && e.altKey) {
			e.preventDefault();
			move(i, vertical);
		} else if (vertical && stop.parts[i + vertical]) {
			e.preventDefault();
			void focus(stop.parts[i + vertical]);
		}
	}
	/** An address pasted where a name goes is its link; a list is more steps; a picture or a
	 * page to read goes under it. */
	function onpaste(e: ClipboardEvent, p: Part) {
		if (pasteOnPage(e, p)) {
			p.title ||= e.clipboardData?.files.length ? 'Look at this' : 'Read this';
			return;
		}
		const text = e.clipboardData?.getData('text/plain').trim() ?? '';
		if (text.includes('\n')) {
			e.preventDefault();
			const under = p.level === 2;
			const added = draftOf(text).flatMap((s) => {
				const url = s.parts.length === 1 && s.parts[0].kind === 'LINK' ? s.parts[0].url : '';
				const kind =
					url && p.kind === 'LINK' ? 'LINK' : s.title.endsWith('?') ? 'QUESTION' : 'STEP';
				const inside =
					url || kind !== 'STEP'
						? []
						: s.parts.map((x) => ({ ...x, level: 2 as const, kind: 'STEP' as const }));
				return under
					? [newPart({ level: 2, title: s.title, url }), ...inside]
					: [newPart({ kind, title: s.title, url }), ...inside];
			});
			const at = stop.parts.indexOf(p);
			const empty = !p.title.trim() && !p.url && !p.note;
			stop.parts.splice(
				empty ? at : under ? at + 1 : blockEnd(stop.parts, at),
				empty ? 1 : 0,
				...added
			);
			void focus(added.at(-1));
			return;
		}
		if (p.url || !/^https?:\/\//i.test(text) || !toUrl(text)) return;
		e.preventDefault();
		p.url = text;
		p.title ||= hostOf(text);
	}
	/** the step a picture is being picked for; null: the stop's page */
	let picking = $state<Part | null>(null);
	async function put(chosen: File[]) {
		const p = picking;
		picking = null;
		if (!p) return void page?.insertFiles(chosen);
		uploading += chosen.length;
		await attach(p, chosen);
		p.title ||= 'Look at this';
		uploading -= chosen.length;
	}
	function pick(p: Part | null) {
		picking = p;
		files?.click();
	}
	const palette = $derived([
		...(['LINK', 'QUESTION', 'CHOICE'] as const).map((kind) => ({
			icon: looks[kind].icon,
			label: looks[kind].label,
			title: undefined,
			run: () => add(kind)
		})),
		{ icon: Image, label: 'Picture', title: 'Picture or file', run: () => pick(null) }
	]);
</script>

<div class="overflow-hidden rounded-2xl border bg-card">
	<div class="flex items-start gap-3 px-5 pt-5">
		<Popover.Root bind:open={choosing}>
			<Popover.Trigger>
				{#snippet child({ props }: { props: Record<string, unknown> })}
					<button
						{...props}
						type="button"
						aria-label="Its picture on the road"
						title="Its picture on the road"
						class="grid size-11 shrink-0 place-items-center rounded-full border border-dashed border-muted-foreground/60 font-hand text-lg text-muted-foreground transition-colors outline-none hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						{#if isRoadIcon(stop.icon)}<RoadIcon name={stop.icon} class="size-5" />{:else}
							<span class="translate-y-0.5">{number}</span>
						{/if}
					</button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content align="start" class="w-74 p-2">
				<div class="grid grid-cols-7 gap-1" role="group" aria-label="Pictures">
					<button
						type="button"
						title="Its number"
						aria-label="Its number"
						aria-pressed={!stop.icon}
						onclick={() => {
							stop.icon = '';
							stop.drew = 'hand';
							choosing = false;
						}}
						class="grid size-9 place-items-center rounded-lg font-hand text-lg text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary/10 aria-pressed:text-primary"
					>
						{number}
					</button>
					{#each ROAD_ICONS as [name, label] (name)}
						<button
							type="button"
							title={label}
							aria-label={label}
							aria-pressed={stop.icon === name}
							onclick={() => {
								stop.icon = name;
								stop.drew = 'hand';
								choosing = false;
							}}
							class="grid size-9 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary/10 aria-pressed:text-primary"
						>
							<RoadIcon {name} />
						</button>
					{/each}
				</div>
			</Popover.Content>
		</Popover.Root>
		<div class="min-w-0 flex-1">
			<input
				bind:value={stop.label}
				maxlength={40}
				autocomplete="off"
				aria-label="Written above it"
				placeholder="Day 1, Week 2, Now…"
				class="block w-full bg-transparent font-hand text-[15px] leading-5 text-primary outline-none placeholder:text-muted-foreground/70"
			/>
			<textarea
				bind:value={stop.title}
				oninput={() => drawIcon(stop)}
				rows={1}
				maxlength={200}
				aria-label="Name of this stop"
				placeholder="Name this stop"
				onpaste={(e) => pasteOnPage(e, stop)}
				class="mt-0.5 block field-sizing-content w-full resize-none bg-transparent text-lg leading-7 font-semibold outline-none placeholder:text-muted-foreground/70"
				onkeydown={(e) => {
					if (e.key !== 'Enter' || e.isComposing) return;
					e.preventDefault();
					page?.focus();
				}}></textarea>
		</div>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props }: { props: Record<string, unknown> })}
					<Button
						{...props}
						variant="ghost"
						size="icon-sm"
						class="text-muted-foreground"
						aria-label="More for this stop"
					>
						<Ellipsis />
					</Button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-48">
				<DropdownMenu.Item disabled={number === 1} onSelect={() => onmove(-1)}>
					<ArrowUp /> Earlier
				</DropdownMenu.Item>
				<DropdownMenu.Item disabled={number === count} onSelect={() => onmove(1)}>
					<ArrowDown /> Later
				</DropdownMenu.Item>
				<DropdownMenu.Separator />
				<DropdownMenu.Item variant="destructive" onSelect={onremove}>
					<Trash2 /> Remove this stop
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>

	<RichText
		bind:value={stop.note}
		bind:api={page}
		bind:uploading
		label="On this stop"
		placeholder="Write anything, or paste a whole page of documentation. / for headings, lists and code"
		class="max-h-[60dvh] min-h-24 overflow-y-auto px-5 py-4 text-[15px] leading-7"
	/>
	{#if uploading}<p class="px-5 pb-3 text-sm text-muted-foreground" role="status">
			Uploading…
		</p>{/if}

	<div class="border-t pt-4 pb-2">
		<h3 class="px-5 text-sm font-semibold">Steps in this stop</h3>
		<ul bind:this={list} class="mt-1">
			{#each stop.parts as p, i (p.key)}
				{@const look = looks[p.kind]}
				{@const option = p.level === 2}
				<li
					data-part={p.key}
					animate:flip={{ duration: 140 }}
					class={cn('group/part px-5', option && 'pl-12')}
				>
					<div class="flex items-start gap-3">
						{#if p.kind === 'STEP'}
							<span
								class="mt-2.75 size-4 shrink-0 rounded-[4px] border border-input"
								aria-hidden="true"
							></span>
						{:else}
							<look.icon class="mt-2.75 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
						{/if}
						<div class="min-w-0 flex-1 py-1.5">
							<input
								data-title
								bind:value={p.title}
								maxlength={200}
								autocomplete="off"
								aria-label={option ? 'Part' : look.label}
								placeholder={option ? 'One of them' : look.ask}
								class="block w-full bg-transparent text-[15px] leading-6.5 outline-none placeholder:text-muted-foreground/70"
								onkeydown={(e) => onkeydown(e, i)}
								onpaste={(e) => onpaste(e, p)}
							/>
							{#if p.url || p.kind === 'LINK' || open[p.key] === 'url'}
								<Input
									data-url
									bind:value={p.url}
									maxlength={2000}
									inputmode="url"
									autocomplete="off"
									aria-label="Address"
									aria-invalid={!!p.url.trim() && !toUrl(p.url)}
									placeholder="Paste its address"
									class="mt-1 mb-1.5"
									onblur={() => {
										if (toUrl(p.url)) p.title ||= hostOf(toUrl(p.url));
									}}
									onkeydown={(e: KeyboardEvent) => {
										if (e.key !== 'Enter' || e.isComposing) return;
										e.preventDefault();
										// its suggested name is there to type over
										if (toUrl(p.url)) p.title ||= hostOf(toUrl(p.url));
										void focus(p, 'title', true);
									}}
								/>
							{/if}
							{#if p.note || open[p.key] === 'note'}
								<div data-note class="mt-1 mb-1.5">
									<TextEditor
										bind:value={p.note}
										label="Note"
										placeholder="Anything worth knowing about it, pictures too"
										class="max-h-80"
									/>
								</div>
							{/if}
						</div>
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props }: { props: Record<string, unknown> })}
									<Button
										{...props}
										variant="ghost"
										size="icon-sm"
										class="mt-1 text-muted-foreground opacity-0 group-focus-within/part:opacity-100 group-hover/part:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100"
										aria-label="More for {p.title || look.label}"
									>
										<Ellipsis />
									</Button>
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content align="end" class="w-56">
								{#if !p.note}
									<DropdownMenu.Item onSelect={() => setTimeout(() => reveal(p, 'note'))}>
										<NotebookPen /> Add a note
									</DropdownMenu.Item>
								{/if}
								<DropdownMenu.Item onSelect={() => pick(p)}>
									<Image /> Add a picture or file
								</DropdownMenu.Item>
								{#if !p.url && p.kind !== 'LINK' && p.kind !== 'CHOICE'}
									<DropdownMenu.Item onSelect={() => setTimeout(() => reveal(p, 'url'))}>
										<Link /> Add a link
									</DropdownMenu.Item>
								{/if}
								{#if p.kind === 'LINK'}
									<DropdownMenu.Item onSelect={() => (p.kind = 'STEP')}>
										<ListChecks /> Something to tick off
									</DropdownMenu.Item>
								{:else if p.kind === 'STEP' && p.url && !option && blockEnd(stop.parts, i) === i + 1}
									<DropdownMenu.Item onSelect={() => (p.kind = 'LINK')}>
										<Link /> Only a link, nothing to tick
									</DropdownMenu.Item>
								{/if}
								{#if canShift(i, 2)}
									<DropdownMenu.Item onSelect={() => (p.level = 2)}>
										<IndentIncrease /> Put under the one above
									</DropdownMenu.Item>
								{:else if canShift(i, 1)}
									<DropdownMenu.Item onSelect={() => (p.level = 1)}>
										<IndentDecrease /> Take out
									</DropdownMenu.Item>
								{/if}
								<DropdownMenu.Item onSelect={() => move(i, -1)}>
									<ArrowUp /> Move up
								</DropdownMenu.Item>
								<DropdownMenu.Item onSelect={() => move(i, 1)}>
									<ArrowDown /> Move down
								</DropdownMenu.Item>
								<DropdownMenu.Separator />
								<DropdownMenu.Item variant="destructive" onSelect={() => drop(i)}>
									<Trash2 /> Remove
								</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</div>
				</li>
			{/each}
		</ul>
		<button
			type="button"
			onclick={() => add('STEP')}
			class="flex w-full items-center gap-3 px-5 py-2 text-left text-[15px] leading-6 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
		>
			<Plus class="size-4 shrink-0" /> Add a step
		</button>
	</div>

	<div
		class="flex flex-wrap gap-y-0.5 border-t px-3 py-2.5"
		role="group"
		aria-label="Put in this stop"
	>
		{#each palette as b (b.label)}
			<Button
				variant="ghost"
				size="sm"
				class="px-2 text-muted-foreground"
				title={b.title}
				onclick={b.run}
			>
				<b.icon />
				{b.label}
			</Button>
		{/each}
	</div>
	<QuizEditor bind:quiz={stop.quiz} bind:must={stop.quizMust} name={stop.key} {onmake} />
	<input
		bind:this={files}
		type="file"
		multiple
		hidden
		aria-label="Picture or file"
		onchange={(e) => {
			void put([...(e.currentTarget.files ?? [])]);
			e.currentTarget.value = '';
		}}
	/>
</div>
