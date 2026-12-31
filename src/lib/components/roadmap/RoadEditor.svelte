<script lang="ts">
	// Drawing a roadmap: the road itself, where stops are added, named and moved, and
	// beside it the page of the stop that's open.
	import { onMount, tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { toast } from 'svelte-sonner';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Footprints from '@lucide/svelte/icons/footprints';
	import Plus from '@lucide/svelte/icons/plus';
	import Redo2 from '@lucide/svelte/icons/redo-2';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { categoryOptions } from '#lib/categories.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import { guardUnsaved } from '#lib/components/app/unsaved.svelte.js';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { blockEnd, everyNode } from '#lib/outline.js';
	import type { OwnRoadmap } from '#lib/server/repositories/roadmaps.js';
	import {
		draftOf,
		drawIcon,
		newPart,
		newStop,
		stopOf,
		toDraft,
		todoStop,
		toLines,
		type DraftLine,
		type DraftStop,
		type TodoRow
	} from '#lib/road-draft.js';
	import type { Stop } from '#lib/roadmap.js';
	import { pasteOnPage } from './attach.js';
	import { cn } from '#lib/utils.js';
	import type { Day } from '#lib/utils/day.js';
	import MakeQuiz from '#lib/components/quiz/MakeQuiz.svelte';
	import { quizSchema, tidyQuiz, type Question } from '#lib/quiz.js';
	import RoadMap from './RoadMap.svelte';
	import StopSheet from './StopSheet.svelte';
	import WalkStop from './WalkStop.svelte';

	type Props = {
		today: Day;
		/** the one being edited; without it, a new one */
		road?: OwnRoadmap;
		/** what a new one begins with */
		start?: DraftStop[];
		example?: string;
		/** the category a new one begins with */
		about?: string;
		/** what a new one is called already */
		called?: string;
		/** the project a new one is drawn for; without it, a new project is made */
		project?: {
			id: string;
			slug: string;
			title: string;
			description?: string | null;
			category?: string;
		};
		/** to-dos that aren't on a road yet */
		waiting?: { project: TodoRow[]; loose: TodoRow[] };
		/** what's asked at its stops */
		quizzes?: Record<string, { must: boolean; questions: Question[] }>;
		error?: string;
	};
	let {
		today,
		road,
		start = [],
		example = '',
		about = '',
		called = '',
		project,
		waiting,
		quizzes,
		error
	}: Props = $props();

	// the page makes a new editor for another roadmap, so what it starts with is enough
	// svelte-ignore state_referenced_locally
	const first = road ? toDraft(road.stages, quizzes) : start;
	let stops = $state<DraftStop[]>(first.length ? first : [newStop()]);
	// svelte-ignore state_referenced_locally
	let title = $state(road?.title ?? project?.title ?? called);
	// svelte-ignore state_referenced_locally
	let description = $state(road?.description ?? project?.description ?? '');
	// svelte-ignore state_referenced_locally
	let category = $state(road?.category ?? (project?.category || about));
	// a stop's or step's own menu leads here with ?stop=
	// svelte-ignore state_referenced_locally
	const sought = road ? page.url.searchParams.get('stop') : null;
	// svelte-ignore state_referenced_locally
	const soughtStop = road?.stages.find((s) => everyNode([s]).some((n) => n.id === sought))?.id;
	// svelte-ignore state_referenced_locally
	let openKey = $state<string | null>(
		(soughtStop && stops.find((s) => s.id === soughtStop)?.key) || null
	);
	const openAt = $derived(
		Math.max(
			0,
			stops.findIndex((s) => s.key === openKey)
		)
	);

	// svelte-ignore state_referenced_locally
	const seen = road ? everyNode(road.stages).map((n) => n.id) : [];
	const lines = $derived<DraftLine[]>(toLines(stops));
	const payload = $derived(
		JSON.stringify({
			title,
			description,
			category,
			threadId: road ? '' : (project?.id ?? ''),
			version: road?.updatedAt.toISOString() ?? '',
			seen,
			lines
		})
	);
	const drawn = $derived<Stop[]>(
		stops.map((s, place) => ({
			id: s.key,
			body: s.title,
			day: null,
			done: road?.stages.find((x) => x.id === s.id)?.done ?? false,
			steps: s.parts
				.filter((p) => p.level === 1 && p.kind !== 'LINK')
				.map((p) => ({ id: p.key, done: false, name: p.title })),
			place,
			closed: null,
			label: s.label,
			icon: s.icon
		}))
	);

	// ---- leaving with something unsaved
	// svelte-ignore state_referenced_locally
	const untouched = payload;
	const guard = guardUnsaved(() => payload !== untouched, 'What you drew here is lost.');
	$effect(() => {
		if (error) guard.leaving = false;
	});

	// ---- the road
	let map = $state<HTMLElement>();
	let sheet = $state<HTMLElement>();
	async function write(at: number) {
		openKey = stops[at]?.key ?? null;
		await tick();
		map?.querySelectorAll<HTMLTextAreaElement>('textarea[data-stop]')[at]?.focus();
	}
	/** the step to put the cursor in, once its stop's page is open */
	let part = $state<string | null>(null);
	function addStep(at: number) {
		learned('step');
		const step = newPart();
		// after the other steps, before links and questions
		const { parts } = stops[at];
		const last = parts.findLastIndex((p) => p.level === 2 || ['STEP', 'CHOICE'].includes(p.kind));
		parts.splice(last + 1, 0, step);
		openStep(at, step.key);
	}
	function openStep(at: number, step: string) {
		openKey = stops[at].key;
		part = step;
	}
	function insert(at: number, ...added: DraftStop[]) {
		stops.splice(at, 0, ...(added.length ? added : [newStop()]));
		void write(at + Math.max(0, added.length - 1));
	}
	function move(from: number, to: number) {
		if (to < 0 || to >= stops.length) return;
		const [s] = stops.splice(from, 1);
		stops.splice(to, 0, s);
	}
	function remove(at: number) {
		const [gone] = stops.splice(at, 1);
		if (!stops.length) stops.push(newStop());
		void write(Math.max(0, at - 1));
		if (!gone.title.trim() && !gone.note.trim() && !gone.parts.length) return;
		toast(`Removed “${gone.title.trim() || `Stop ${at + 1}`}”`, {
			action: {
				label: 'Undo',
				onClick: () => {
					if (!stops.some((s) => s.key === gone.key)) stops.splice(at, 0, gone);
					openKey = gone.key;
				}
			}
		});
	}

	// ---- to-dos of the project that aren't on the road
	const FEW = 6;
	let allWaiting = $state(false);
	const onRoad = $derived(new Set(stops.map((s) => s.item)));
	const left = $derived([
		...(waiting?.project ?? []).filter((t) => !onRoad.has(t.id)),
		...(waiting?.loose ?? []).filter((t) => !onRoad.has(t.id)).map((t) => ({ ...t, loose: true }))
	]);
	function putOn(todo: TodoRow) {
		const s = stops[openAt];
		const blank = !s.title.trim() && !s.note.trim() && !s.parts.length;
		if (blank) stops.splice(openAt, 1, todoStop(todo));
		else stops.push(todoStop(todo));
		openKey = stops[blank ? openAt : stops.length - 1].key;
	}

	// ---- undo and redo: the whole road, as it was each time you paused
	let past = $state.raw<string[]>([]);
	let future = $state.raw<string[]>([]);
	// svelte-ignore state_referenced_locally
	let last = JSON.stringify(stops);
	function note() {
		const now = JSON.stringify(stops);
		if (now === last) return;
		past = [...past.slice(-99), last];
		future = [];
		last = now;
	}
	$effect(() => {
		if (JSON.stringify(stops) === last) return;
		const wait = setTimeout(note, 350);
		return () => clearTimeout(wait);
	});
	function back() {
		note();
		const to = past.at(-1);
		if (to === undefined) return;
		past = past.slice(0, -1);
		future = [...future, last];
		show(to);
	}
	function again() {
		const to = future.at(-1);
		if (to === undefined) return;
		future = future.slice(0, -1);
		past = [...past, last];
		show(to);
	}
	function show(road: string) {
		last = road;
		stops = JSON.parse(road) as DraftStop[];
	}

	// ---- walking it: the road as it will be read, one stop at a time
	/** the stop you're at; past the last one you're there. null: drawing */
	let walkAt = $state<number | null>(null);
	/** the road draws itself once, not each time you come back to it */
	let drew = $state(false);
	const ticked = new SvelteSet<string>();
	/** Ticked while walking; of a "pick one", one is enough. */
	function tried({ parts }: DraftStop, key: string) {
		if (ticked.has(key)) return true;
		const at = parts.findIndex((p) => p.key === key);
		return (
			parts[at]?.kind === 'CHOICE' &&
			parts.slice(at + 1, blockEnd(parts, at)).some((p) => ticked.has(p.key))
		);
	}
	const walked = $derived<Stop[]>(
		drawn.map((s, i) => ({
			...s,
			body: s.body.trim() || `Stop ${i + 1}`,
			done: i < (walkAt ?? 0),
			closed: i,
			steps: s.steps.map((p) => ({ ...p, done: tried(stops[i], p.id) }))
		}))
	);
	const steps = $derived(drawn.reduce((n, s) => n + s.steps.length, 0));
	function walk() {
		learned('walk');
		ticked.clear();
		drew = true;
		walkAt = 0;
		scrollTo({ top: 0, behavior: 'smooth' });
	}
	function go(by: 1 | -1) {
		if (walkAt === null) return;
		walkAt = Math.max(0, Math.min(stops.length, walkAt + by));
		// on narrow screens the stop is above the road
		if (sheet && sheet.getBoundingClientRect().top < 0)
			sheet.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
	function writeHere() {
		if (walkAt !== null) openKey = stops[Math.min(walkAt, stops.length - 1)].key;
		walkAt = null;
	}

	// ---- the quiz of a stop, written by an AI
	let making = $state(false);

	// ---- saving
	let named = $state<HTMLInputElement>();
	let nameless = $state(false);
	let saving = $state<HTMLElement>();
	// if it isn't saved, the page goes to this address: with what it was opened with, or it
	// would be another page, and the drawing gone
	const action = $derived(
		[...page.url.searchParams]
			.filter(([k]) => !k.startsWith('/'))
			.reduce((to, [k, v]) => `${to}&${k}=${encodeURIComponent(v)}`, '?/save')
	);
	function beforeSave(e: MouseEvent) {
		for (const s of stops) {
			const wrong = quizSchema.safeParse(tidyQuiz(s.quiz)).error?.issues[0].message;
			if (!wrong) continue;
			e.preventDefault();
			walkAt = null;
			open(s.key);
			toast.error(wrong);
			return;
		}
		if (title.trim()) return;
		e.preventDefault();
		nameless = true;
		scrollTo({ top: 0, behavior: 'smooth' });
		named?.focus({ preventScroll: true });
	}
	function onkey(e: KeyboardEvent) {
		if (e.defaultPrevented || e.isComposing) return;
		const command = e.metaKey || e.ctrlKey;
		const at = e.target instanceof HTMLElement ? e.target : null;
		const writing = !!at?.closest('input, textarea, [contenteditable=true]');
		if (command && e.key.toLowerCase() === 's') {
			e.preventDefault();
			walkAt = null;
			void tick().then(() => saving?.querySelector<HTMLElement>('[type=submit]')?.click());
		} else if (writing || at?.closest('[role=dialog], [role=menu]')) return;
		else if (command && e.key.toLowerCase() === 'z' && walkAt === null) {
			e.preventDefault();
			if (e.shiftKey) again();
			else back();
		} else if (walkAt !== null && !command && !e.altKey) {
			if (e.key === 'ArrowRight') go(1);
			else if (e.key === 'ArrowLeft') go(-1);
			else if (e.key === 'Escape') walkAt = null;
			else return;
			e.preventDefault();
		}
	}

	// ---- one thing to try at a time, until you've done it once
	const TIPS = [
		['enter', 'Press Enter after a name, and the road goes on'],
		['pull', 'Pull a ring: the road bends, and you can let go somewhere else'],
		['step', 'Press the small + after a stop to give it a step'],
		['walk', 'Now walk it, and see how it feels']
	] as const;
	type Tip = (typeof TIPS)[number][0];
	const KNOWN = 'noto-road-tips';
	let known = $state<string[] | null>(null);
	const tip = $derived(known && TIPS.find(([t]) => !known?.includes(t)));
	onMount(() => {
		try {
			known = (localStorage.getItem(KNOWN) ?? '').split(' ');
		} catch {
			known = [];
		}
	});
	function learned(t: Tip) {
		if (!known || known.includes(t)) return;
		known = [...known, t];
		try {
			localStorage.setItem(KNOWN, known.join(' '));
		} catch {
			// storage is off: it's only a tip
		}
	}
	function open(key: string) {
		openKey = key;
		// on narrow screens its page is under the road
		if (sheet && sheet.getBoundingClientRect().top > innerHeight - 120)
			sheet.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
	function onkeydown(e: KeyboardEvent, i: number) {
		if (e.isComposing) return;
		const by = ['ArrowUp', 'ArrowLeft'].includes(e.key)
			? -1
			: ['ArrowDown', 'ArrowRight'].includes(e.key)
				? 1
				: 0;
		const s = stops[i];
		if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
			e.preventDefault();
			if (!s.title.trim()) return;
			learned('enter');
			insert(i + 1);
		} else if (e.key === 'Backspace' && !s.title && stops.length > 1) {
			if (s.parts.length || s.note) return;
			e.preventDefault();
			remove(i);
		} else if (by && e.altKey) {
			e.preventDefault();
			move(i, i + by);
			void write(stops.indexOf(s));
		}
	}
	/** Several lines at once: a list from a chat, a site or a document. A page to read, a chat
	 * or a picture isn't a list of stops: it goes on this one. */
	function onpaste(e: ClipboardEvent, i: number) {
		if (pasteOnPage(e, stops[i])) {
			drawIcon(stops[i]);
			openKey = stops[i].key;
			return;
		}
		const text = e.clipboardData?.getData('text/plain') ?? '';
		if (!text.trim().includes('\n')) return;
		const added = draftOf(text);
		if (!added.length) return;
		e.preventDefault();
		const s = stops[i];
		const empty = !s.title.trim() && !s.parts.length && !s.note;
		if (empty) stops.splice(i, 1);
		insert(empty ? i : i + 1, ...added);
	}
</script>

{#snippet name(i: number)}
	<textarea
		data-stop
		bind:value={stops[i].title}
		oninput={() => drawIcon(stops[i])}
		rows={1}
		maxlength={200}
		aria-label="Stop {i + 1}"
		placeholder={i ? 'And then?' : 'What comes first?'}
		onfocus={() => (openKey = stops[i].key)}
		onkeydown={(e) => onkeydown(e, i)}
		onpaste={(e) => onpaste(e, i)}
		class={cn(
			'mt-0.5 block field-sizing-content max-h-20 w-full resize-none rounded-md bg-transparent px-1 py-0.5 text-sm leading-5 outline-none placeholder:text-muted-foreground/70 hover:bg-secondary/60 focus:bg-secondary/60 in-[.text-center]:text-center in-[.text-left]:-ml-1',
			i === openAt && 'font-medium'
		)}></textarea>
{/snippet}

<svelte:head><title>{road ? `Edit ${road.title}` : 'New roadmap'} · Sketchroad</title></svelte:head>

<svelte:window onkeydown={onkey} />

<!-- as high as the window, so the bar is always in the same place -->
<Form
	{action}
	class="-mb-10 flex min-h-[calc(100dvh-7.5rem)] flex-col"
	onsubmit={() => (guard.leaving = true)}
>
	<input type="hidden" name="data" value={payload} />
	<header class="mb-10">
		<h1 class="sr-only">{road ? 'Edit the roadmap' : 'New roadmap'}</h1>
		<!-- svelte-ignore a11y_autofocus -->
		<input
			bind:this={named}
			bind:value={title}
			autofocus={!road}
			maxlength={120}
			autocomplete="off"
			aria-label="Name"
			aria-invalid={nameless && !title.trim()}
			placeholder={example ? `Name it, like “${example}”` : 'Where does this road lead?'}
			onkeydown={(e) => {
				if (e.key !== 'Enter' || e.isComposing) return;
				e.preventDefault();
				void write(0);
			}}
			class="block w-full bg-transparent text-[1.75rem] leading-9 font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60 max-sm:text-2xl"
		/>
		<textarea
			bind:value={description}
			rows={1}
			maxlength={2000}
			aria-label="What it’s for"
			placeholder="What it’s for, and for whom (optional)"
			class="mt-2 block field-sizing-content w-full max-w-2xl resize-none bg-transparent text-[15px] leading-7 text-muted-foreground outline-none placeholder:text-muted-foreground/70"
		></textarea>
		<Picker
			bind:value={category}
			label="Category"
			size="sm"
			options={categoryOptions}
			class="mt-3 w-fit gap-2 text-muted-foreground"
		/>
		{#if nameless && !title.trim()}
			<p class="mt-2 text-sm text-destructive" role="alert">Give it a name, then save.</p>
		{:else if error}<p class="mt-2 text-sm text-destructive" role="alert">{error}</p>{/if}
	</header>

	<div
		class="grid items-start gap-x-12 gap-y-10 pb-10 xl:grid-cols-[minmax(0,1fr)_28rem] xl:grid-rows-[auto_1fr]"
	>
		<div bind:this={map}>
			{#if walkAt === null}
				<RoadMap
					stops={drawn}
					goal={title.trim() || 'Where it leads'}
					{today}
					intro={!road && !drew}
					selected={stops[openAt].key}
					onselect={open}
					edit={{
						name,
						insert: (at: number) => insert(at),
						move: (from: number, to: number) => {
							learned('pull');
							move(from, to);
						},
						addStep,
						openStep
					}}
				/>
				{#if tip}
					{#key tip[0]}
						<p class="appear mt-8 font-hand text-lg text-muted-foreground max-sm:hidden">
							{tip[1]}
						</p>
					{/key}
				{/if}
			{:else}
				<RoadMap
					stops={walked}
					goal={title.trim() || 'Where it leads'}
					{today}
					selected={stops[walkAt]?.key ?? null}
					onselect={(id: string) => (walkAt = stops.findIndex((s) => s.key === id))}
				/>
			{/if}
		</div>
		<aside
			bind:this={sheet}
			class={cn(
				'scroll-mt-20 xl:sticky xl:top-22 xl:row-span-2',
				walkAt !== null && 'max-xl:order-first'
			)}
			aria-label="This stop"
		>
			{#if walkAt === null}
				{#key stops[openAt].key}
					<StopSheet
						bind:stop={stops[openAt]}
						number={openAt + 1}
						count={stops.length}
						onmove={(by: 1 | -1) => move(openAt, openAt + by)}
						onremove={() => remove(openAt)}
						bind:part
						onmake={() => (making = true)}
					/>
				{/key}
			{:else}
				{#key walkAt}
					<div class="appear" aria-live="polite">
						{#if walkAt < stops.length}
							<WalkStop stop={stops[walkAt]} number={walkAt + 1} {ticked} onwrite={writeHere} />
						{:else}
							<div class="rounded-2xl border bg-card p-6">
								<h2 class="font-hand text-2xl leading-8">And there you are.</h2>
								<p class="mt-2 text-[15px] leading-7 text-muted-foreground">
									{stops.length}
									{stops.length === 1 ? 'stop' : 'stops'}{steps
										? ` and ${steps} ${steps === 1 ? 'step' : 'steps'}`
										: ''}. Save it, and the first one is waiting for you.
								</p>
							</div>
						{/if}
					</div>
				{/key}
			{/if}
		</aside>
		{#if walkAt === null && left.length}
			<section class="xl:col-start-1" aria-label="Not on the road yet">
				<h2 class="text-sm font-semibold">Not on the road yet</h2>
				<ul class="mt-2 grid max-w-3xl gap-x-8 sm:grid-cols-2">
					{#each allWaiting ? left : left.slice(0, FEW) as t (t.id)}
						<li class="min-w-0">
							<button
								type="button"
								onclick={() => putOn(t)}
								class="group/put flex w-full items-start gap-3 rounded-md py-1.5 text-left text-[15px] leading-6 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
								aria-label="Put on the road: {stopOf(t.body).title}"
							>
								<Plus class="mt-1 size-4 shrink-0 group-hover/put:text-primary" />
								<span class="min-w-0">
									<span class="line-clamp-2">{stopOf(t.body).title}</span>
									{#if 'loose' in t}<span class="block text-xs">in no project</span>{/if}
								</span>
							</button>
						</li>
					{/each}
				</ul>
				{#if left.length > FEW}
					<Button
						variant="ghost"
						size="sm"
						class="mt-1 -ml-2.5 text-muted-foreground"
						onclick={() => (allWaiting = !allWaiting)}
					>
						{allWaiting ? 'Show fewer' : `Show all ${left.length}`}
					</Button>
				{/if}
			</section>
		{/if}
	</div>

	<div
		bind:this={saving}
		role="toolbar"
		aria-label="Roadmap"
		class="sticky bottom-6 z-30 mx-auto mt-auto flex items-center gap-1 rounded-2xl border bg-popover p-1.5 shadow-lg max-sm:bottom-4 max-sm:w-full"
	>
		{#if walkAt === null}
			<Button
				variant="ghost"
				class="text-muted-foreground"
				href={road
					? resolve('/(app)/roadmap/[id]', { id: road.id })
					: project
						? `${resolve('/(app)/projects/[slug]', { slug: project.slug })}?view=roadmap`
						: resolve('/(app)/roadmap/new')}
			>
				Cancel
			</Button>
			<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
			<Button
				variant="ghost"
				size="icon"
				aria-label="Undo"
				title="Undo (⌘Z)"
				disabled={!past.length}
				onclick={back}
			>
				<Undo2 />
			</Button>
			<Button
				variant="ghost"
				size="icon"
				aria-label="Redo"
				title="Redo (⇧⌘Z)"
				disabled={!future.length}
				onclick={again}
			>
				<Redo2 />
			</Button>
			<span class="mx-1 h-5 w-px bg-border" aria-hidden="true"></span>
			<Button variant="ghost" title="Go down the road as it will be read" onclick={walk}>
				<Footprints /> Walk it
			</Button>
		{:else}
			<Button variant="ghost" onclick={() => (walkAt = null)}>Keep drawing</Button>
			<span class="mx-1 h-5 w-px bg-border max-sm:hidden" aria-hidden="true"></span>
			<Button
				variant="ghost"
				size="icon"
				aria-label="The stop before"
				disabled={!walkAt}
				onclick={() => go(-1)}
			>
				<ArrowLeft />
			</Button>
			<span class="min-w-14 text-center text-sm text-muted-foreground tabular-nums">
				{walkAt < stops.length ? `${walkAt + 1} of ${stops.length}` : 'The end'}
			</span>
			{#if walkAt < stops.length}
				<Button variant="secondary" class="max-sm:ml-auto" onclick={() => go(1)}>
					{walkAt < stops.length - 1 ? 'Next stop' : 'To the end'}
					<ArrowRight />
				</Button>
			{/if}
		{/if}
		{#if walkAt === null || walkAt >= stops.length}
			<SubmitButton class="ml-1 max-sm:ml-auto" title="Save (⌘S)" onclick={beforeSave}>
				Save
			</SubmitButton>
		{/if}
	</div>
</Form>

<MakeQuiz bind:open={making} bind:stops at={openAt} road={title} />
