<script lang="ts">
	// Drawing a roadmap: the road itself, where stops are added, named and moved, and
	// beside it the page of the stop that's open.
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import Form from '#lib/components/app/Form.svelte';
	import { guardUnsaved } from '#lib/components/app/unsaved.svelte.js';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { OwnRoadmap } from '#lib/server/repositories/roadmaps.js';
	import {
		draftOf,
		newPart,
		newStop,
		toDraft,
		toLines,
		type DraftLine,
		type DraftStop
	} from '#lib/road-draft.js';
	import type { Stop } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import type { Day } from '#lib/utils/day.js';
	import RoadMap from './RoadMap.svelte';
	import StopSheet from './StopSheet.svelte';

	type Props = {
		today: Day;
		/** the one being edited; without it, a new one */
		road?: OwnRoadmap;
		/** what a new one begins with */
		start?: DraftStop[];
		example?: string;
		/** the project a new one will be shown in */
		project?: { id: string; title: string };
		error?: string;
	};
	let { today, road, start = [], example = '', project, error }: Props = $props();

	// the page makes a new editor for another roadmap, so what it starts with is enough
	// svelte-ignore state_referenced_locally
	const first = road ? toDraft(road.stages) : start;
	let stops = $state<DraftStop[]>(first.length ? first : [newStop()]);
	// svelte-ignore state_referenced_locally
	let title = $state(road?.title ?? '');
	// svelte-ignore state_referenced_locally
	let description = $state(road?.description ?? '');
	let openKey = $state<string | null>(null);
	const openAt = $derived(
		Math.max(
			0,
			stops.findIndex((s) => s.key === openKey)
		)
	);

	const lines = $derived<DraftLine[]>(toLines(stops));
	const payload = $derived(
		JSON.stringify({
			title,
			description,
			threadId: road ? '' : (project?.id ?? ''),
			version: road?.updatedAt.toISOString() ?? '',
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
	async function remove(at: number) {
		const s = stops[at];
		if (s.parts.some((p) => p.title || p.url) || s.note.trim()) {
			const yes = await confirm({
				title: `Remove “${s.title || `Stop ${at + 1}`}”?`,
				description: 'What’s in it goes too.',
				confirmLabel: 'Remove',
				destructive: true
			});
			if (!yes) return;
		}
		stops.splice(at, 1);
		if (!stops.length) stops.push(newStop());
		void write(Math.max(0, at - 1));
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
			if (s.title.trim()) insert(i + 1);
		} else if (e.key === 'Backspace' && !s.title && stops.length > 1) {
			if (s.parts.length || s.note) return;
			e.preventDefault();
			void remove(i);
		} else if (by && e.altKey) {
			e.preventDefault();
			move(i, i + by);
			void write(stops.indexOf(s));
		}
	}
	/** Several lines at once: a list from a chat, a site or a document. */
	function onpaste(e: ClipboardEvent, i: number) {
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

<svelte:head><title>{road ? `Edit ${road.title}` : 'New roadmap'} · Noto</title></svelte:head>

<Form action="?/save" onsubmit={() => (guard.leaving = true)}>
	<input type="hidden" name="data" value={payload} />
	<header class="mb-10 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
		<div class="min-w-0 flex-1 basis-80">
			<h1 class="sr-only">{road ? 'Edit the roadmap' : 'New roadmap'}</h1>
			<input
				bind:value={title}
				maxlength={120}
				autocomplete="off"
				aria-label="Name"
				placeholder={example ? `Name it, like “${example}”` : 'Where does this road lead?'}
				class="block w-full bg-transparent text-[1.75rem] leading-9 font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
			/>
			<textarea
				bind:value={description}
				rows={1}
				maxlength={2000}
				aria-label="What it’s for"
				placeholder="What it’s for, and for whom (optional)"
				class="mt-2 block field-sizing-content w-full max-w-2xl resize-none bg-transparent text-[15px] leading-7 text-muted-foreground outline-none placeholder:text-muted-foreground/70"
			></textarea>
			{#if project && !road}
				<p class="mt-1 text-sm text-muted-foreground">It will be shown in {project.title}.</p>
			{/if}
			{#if error}<p class="mt-2 text-sm text-destructive" role="alert">{error}</p>{/if}
		</div>
		<div class="flex items-center gap-2">
			<Button
				variant="ghost"
				href={road
					? resolve('/(app)/roadmap/[id]', { id: road.id })
					: resolve('/(app)/roadmap/new')}
			>
				Cancel
			</Button>
			<SubmitButton>Save</SubmitButton>
		</div>
	</header>

	<div class="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_28rem]">
		<div bind:this={map}>
			<RoadMap
				stops={drawn}
				goal={title.trim() || 'Where it leads'}
				{today}
				selected={stops[openAt].key}
				onselect={open}
				edit={{ name, insert: (at: number) => insert(at), move, addStep, openStep }}
			/>
			<p class="mt-6 text-sm text-muted-foreground max-sm:hidden">
				The rings are stops, the small marks between them are the steps to get there. Press a + on
				the line to add either one. Enter makes the next stop, and rings can be dragged.
			</p>
		</div>
		<aside bind:this={sheet} class="scroll-mt-20 xl:sticky xl:top-22" aria-label="This stop">
			{#key stops[openAt].key}
				<StopSheet
					bind:stop={stops[openAt]}
					number={openAt + 1}
					count={stops.length}
					onmove={(by: 1 | -1) => move(openAt, openAt + by)}
					onremove={() => remove(openAt)}
					bind:part
				/>
			{/key}
		</aside>
	</div>
</Form>
