<script lang="ts">
	// Making a roadmap is choosing: which to-dos lead there, and in which order.
	// New stops are written here too. What's left out stays an ordinary to-do.
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Check from '@lucide/svelte/icons/check';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import RoadSource from '#lib/components/roadmap/RoadSource.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { MAX_STOPS } from '#lib/schemas/roadmap.js';
	import { inOrder } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const here = resolve('/(app)/roadmap/edit');

	type Row = { key: string; id?: string; text: string; done: boolean };
	const toRow = (i: { id: string; body: string; status: string | null }): Row => ({
		key: i.id,
		id: i.id,
		text: i.body.split('\n')[0],
		done: i.status === 'DONE'
	});
	/** Its roadmap as it is; the first time, all its open to-dos, to take from. */
	const saved = () => (data.material.own.some((i) => i.stop !== null) ? road() : suggested());
	const suggested = () =>
		data.material.own
			.filter((i) => i.status === 'OPEN')
			.slice(0, MAX_STOPS)
			.map(toRow);
	const road = () =>
		inOrder(
			data.material.own
				.filter((i) => i.stop !== null)
				.map((i) => ({
					...i,
					day: null,
					done: i.status === 'DONE',
					steps: [],
					place: i.stop ?? 0,
					closed: i.closedAt?.getTime() ?? null
				}))
		).map(toRow);

	let rows = $state<Row[]>([]);
	let title = $state('');
	let questions = $state(false);
	let notes = $state(false);
	let writing = $state('');
	// another project was picked: start from its own roadmap
	$effect.pre(() => {
		void data.project?.id;
		rows = saved();
	});

	const making = $derived(!data.material.own.some((i) => i.stop !== null));
	const chosen = $derived(new Set(rows.map((r) => r.id)));
	const left = $derived(
		[
			{ title: `Other to-dos in ${data.project?.title}`, items: data.material.own },
			{ title: 'To-dos in no project', items: data.material.loose }
		]
			.map((g) => ({ ...g, items: g.items.filter((i) => !chosen.has(i.id)).map(toRow) }))
			.filter((g) => g.items.length)
	);
	const payload = $derived(
		JSON.stringify({
			target: data.project?.id ?? 'new',
			title,
			stops: rows.map((r) => ({ id: r.id, text: r.text.slice(0, 500) })),
			questions,
			notes
		})
	);

	let n = 0;
	function write() {
		const text = writing.trim();
		if (!text) return;
		rows.push({ key: `new-${n++}`, text, done: false });
		writing = '';
	}
	function move(from: number, to: number) {
		if (to < 0 || to >= rows.length) return;
		const [r] = rows.splice(from, 1);
		rows.splice(to, 0, r);
	}

	let list = $state<HTMLOListElement>();
	let held = $state<string | null>(null);
	/** Hold the grip and pull: the row changes places as it passes the others. */
	function grab(e: PointerEvent, key: string) {
		if (e.button !== 0) return;
		e.preventDefault();
		held = key;
		const stop = new AbortController();
		window.addEventListener(
			'pointermove',
			(m) => {
				const at = rows.findIndex((r) => r.key === key);
				const boxes = [...(list?.children ?? [])].map((el) => el.getBoundingClientRect());
				const to = boxes.findIndex((b) => m.clientY >= b.top && m.clientY <= b.bottom);
				// only once past its middle, so two rows of different height don't flicker
				if (to < 0 || to === at) return;
				const middle = (boxes[to].top + boxes[to].bottom) / 2;
				if (to > at ? m.clientY > middle : m.clientY < middle) move(at, to);
			},
			{ signal: stop.signal }
		);
		for (const type of ['pointerup', 'pointercancel'])
			window.addEventListener(
				type,
				() => {
					stop.abort();
					held = null;
				},
				{ signal: stop.signal }
			);
	}
</script>

<PageHeader
	title={making || !data.project ? 'New roadmap' : `Roadmap for ${data.project.title}`}
	description={making
		? undefined
		: 'Choose the to-dos that lead to the goal and put them in order. Anything you leave out stays an ordinary to-do.'}
/>
{#if making}<RoadSource value="project" projectId={data.project?.id} />{/if}

<Form action="?/save" class="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
	<input type="hidden" name="data" value={payload} />
	<div class="grid min-w-0 gap-10">
		<Section title="Stops" count={rows.length}>
			{#if making && data.project && rows.some((r) => r.id)}
				<p class="mb-3 text-sm text-muted-foreground">
					Its open to-dos are in already. Put them in order and take out what doesn’t lead there;
					those stay ordinary to-dos.
				</p>
			{/if}
			<ol bind:this={list} class="grid gap-1">
				{#each rows as r, i (r.key)}
					<li
						animate:flip={{ duration: 160 }}
						class={cn(
							'group/row flex items-center gap-3 rounded-lg py-1.5 pr-1 pl-1 transition-colors hover:bg-card',
							held === r.key && 'bg-secondary'
						)}
					>
						<!-- the arrows do the same from the keyboard -->
						<!-- svelte-ignore a11y_no_static_element_interactions -->
						<span
							class="cursor-grab touch-none p-1 text-muted-foreground/60 hover:text-foreground active:cursor-grabbing"
							onpointerdown={(e) => grab(e, r.key)}
							title="Drag to move"
						>
							<GripVertical class="size-4" />
						</span>
						<span class="w-6 text-right font-hand text-lg leading-none text-muted-foreground">
							{#if r.done}<Check class="ml-auto size-4" aria-label="Done" />{:else}{i + 1}{/if}
						</span>
						<span
							class={cn('min-w-0 flex-1 text-[15px] leading-6', r.done && 'text-muted-foreground')}
						>
							{r.text}
						</span>
						<span
							class="flex shrink-0 text-muted-foreground opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 pointer-coarse:opacity-100"
						>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Move up: {r.text}"
								disabled={!i}
								onclick={() => move(i, i - 1)}
							>
								<ArrowUp />
							</Button>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Move down: {r.text}"
								disabled={i === rows.length - 1}
								onclick={() => move(i, i + 1)}
							>
								<ArrowDown />
							</Button>
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Leave out: {r.text}"
								title={r.id ? 'Leave out (it stays a to-do)' : 'Remove'}
								onclick={() => rows.splice(i, 1)}
							>
								<X />
							</Button>
						</span>
					</li>
				{/each}
			</ol>
			<div class="mt-3 flex gap-2">
				<Input
					bind:value={writing}
					maxlength={500}
					aria-label="New stop"
					placeholder={rows.length ? 'And then…' : 'What comes first?'}
					onkeydown={(e: KeyboardEvent) => {
						if (e.key !== 'Enter' || e.isComposing) return;
						e.preventDefault();
						write();
					}}
				/>
				<Button variant="outline" onclick={write} disabled={!writing.trim()}><Plus /> Add</Button>
			</div>
		</Section>

		{#each left as g (g.title)}
			<Section title={g.title} count={g.items.length}>
				{#snippet action()}
					<Button
						variant="ghost"
						size="sm"
						class="text-muted-foreground"
						onclick={() => rows.push(...g.items)}
					>
						Add all
					</Button>
				{/snippet}
				<ul class="grid gap-0.5">
					{#each g.items as r (r.key)}
						<li>
							<button
								type="button"
								class="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-[15px] leading-6 text-muted-foreground transition-colors outline-none hover:bg-card hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
								onclick={() => rows.push(r)}
							>
								<Plus class="size-4 shrink-0" />
								<span class="min-w-0">{r.text}</span>
							</button>
						</li>
					{/each}
				</ul>
			</Section>
		{/each}
	</div>

	<div class="grid gap-6 rounded-2xl border bg-card p-6 max-lg:order-first lg:sticky lg:top-22">
		<div class="grid gap-1.5">
			<span class="text-sm font-medium">Project</span>
			<Picker
				label="Project"
				value={data.project?.id ?? 'new'}
				options={[
					{ value: 'new', label: 'A new project' },
					...data.projects.map((p) => ({ value: p.id, label: p.title }))
				]}
				onchange={(v: string) =>
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
					goto(v === 'new' ? here : `${here}?project=${v}`, { replaceState: true, reset: false })}
			/>
		</div>
		{#if !data.project}
			<Field label="The goal" hint="the project's name">
				<Input
					bind:value={title}
					maxlength={120}
					autocomplete="off"
					placeholder="e.g. Run a half marathon"
				/>
			</Field>
		{/if}
		{#if data.material.questions || data.material.notes}
			<div class="grid gap-3 text-sm">
				<p class="text-muted-foreground">In no project yet. Bring them along?</p>
				{#if data.material.questions}
					<label class="flex items-center gap-2.5">
						<Checkbox bind:checked={questions} />
						{data.material.questions}
						{data.material.questions === 1 ? 'open question' : 'open questions'}
					</label>
				{/if}
				{#if data.material.notes}
					<label class="flex items-center gap-2.5">
						<Checkbox bind:checked={notes} />
						{data.material.notes}
						{data.material.notes === 1 ? 'sticky note' : 'sticky notes'}
					</label>
				{/if}
			</div>
		{/if}
		{#if form?.roadError}<p class="text-sm text-destructive" role="alert">{form.roadError}</p>{/if}
		<SubmitButton>Save the roadmap</SubmitButton>
		<p class="text-sm leading-6 text-muted-foreground">
			Planned it in a chat?
			<a
				href="{resolve('/(app)/import')}{data.project ? `?project=${data.project.id}` : ''}"
				class="text-foreground underline decoration-dotted underline-offset-4 hover:text-primary"
			>
				Paste it instead
			</a>.
		</p>
	</div>
</Form>
