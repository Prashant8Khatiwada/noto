<script lang="ts">
	// A roadmap as an article: write around the stops, tick what else may be read,
	// then look at the page before anyone else can.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Milestone from '@lucide/svelte/icons/milestone';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import TextEditor from '#lib/components/items/TextEditor.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { noteLabel } from '#lib/reference.js';
	import { stopName } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const m = $derived(data.material);
	const live = $derived(data.state.slug ? `${page.url.origin}/r/${data.state.slug}` : null);

	// filled in once; the page is made anew for another project
	const start = untrack(() => {
		const c = data.state.choices;
		return {
			title: c?.title ?? data.material.thread.title,
			author: c?.author ?? data.state.author,
			intro: c?.intro ?? '',
			dates: c?.dates ?? false,
			stops: data.material.stops.map((s) => {
				const was = c?.stops.find((x) => x.id === s.id);
				// the road itself is what gets published, so its stops start ticked
				return { id: s.id, on: was?.on ?? true, steps: was?.steps ?? true, note: was?.note ?? '' };
			}),
			notes: c?.notes ?? [],
			decisions: c?.decisions ?? []
		};
	});
	let title = $state(start.title);
	let author = $state(start.author);
	let intro = $state(start.intro);
	let dates = $state(start.dates);
	let stops = $state(start.stops);
	let notes = $state<string[]>(start.notes);
	let decisions = $state<string[]>(start.decisions);
	const payload = $derived(
		JSON.stringify({ title, author, intro, dates, stops, notes, decisions })
	);

	const groups = $derived(
		[
			{ title: 'Reference', items: m.notes.filter((n) => n.tags.length || n.body.startsWith('#')) },
			{
				title: 'Notes from the timeline',
				items: m.notes.filter((n) => !n.tags.length && !n.body.startsWith('#'))
			}
		].filter((g) => g.items.length)
	);
	const toggle = (list: string[], id: string, on: boolean) =>
		on ? [...list, id] : list.filter((x) => x !== id);

	let copied = $state(false);
	async function copy() {
		if (!live) return;
		await navigator.clipboard.writeText(live);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<PageHeader
	title="Publish this roadmap"
	description="It becomes an article anyone can read. You see the page first, and nothing is public until you say so."
/>

{#snippet pick(text: string, on: boolean, set: (on: boolean) => void)}
	<li>
		<label
			class="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 leading-6 transition-colors hover:bg-card"
		>
			<Checkbox class="mt-1" checked={on} onCheckedChange={(v) => set(v === true)} />
			<span class={cn('min-w-0 break-words', !on && 'text-muted-foreground')}>{text}</span>
		</label>
	</li>
{/snippet}

{#if m.stops.length}
	<div class="mx-auto max-w-3xl">
		{#if live}
			<div
				class="mb-10 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border bg-card px-5 py-4"
			>
				<p class="min-w-0 flex-1 basis-72">
					<span class="block font-medium">
						{data.state.changed ? 'Public, with changes you haven’t published' : 'Public'}
					</span>
					<!-- eslint-disable svelte/no-navigation-without-resolve -- a full address -->
					<a
						href={live}
						target="_blank"
						class="block truncate text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
					>
						{live}
					</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				</p>
				<div class="flex items-center gap-1">
					<Button variant="outline" size="sm" onclick={copy}>
						{#if copied}<Check /> Copied{:else}<Copy /> Copy link{/if}
					</Button>
					<ConfirmAction
						action="?/unpublish&project={m.thread.id}"
						label="Unpublish"
						question="Take this page offline?"
						description="Its address stops working at once. What you wrote here is kept."
						confirmLabel="Unpublish"
						success="It’s not public any more"
					/>
				</div>
			</div>
		{/if}

		<Form action="?/save&project={m.thread.id}" class="grid gap-14">
			<input type="hidden" name="data" value={payload} />

			<div class="grid gap-6">
				<div class="grid gap-6 sm:grid-cols-[minmax(0,1fr)_14rem]">
					<Field label="Title">
						<Input bind:value={title} maxlength={120} autocomplete="off" />
					</Field>
					<Field label="Your public name">
						<Input
							bind:value={author}
							maxlength={60}
							autocomplete="off"
							placeholder="The name readers see"
						/>
					</Field>
				</div>
				<div class="grid gap-1.5">
					<span class="text-sm font-medium">
						Introduction <span class="font-normal text-muted-foreground">(optional)</span>
					</span>
					<TextEditor
						bind:value={intro}
						label="Introduction"
						rows={3}
						placeholder="Who is this for, and where does it lead?"
						class="text-base leading-7"
					/>
				</div>
			</div>

			<Section title="Stops" count={stops.filter((s) => s.on).length}>
				{#snippet action()}
					<label class="flex items-center gap-2.5 text-sm text-muted-foreground">
						Show dates <Switch bind:checked={dates} />
					</label>
				{/snippet}
				<ol class="divide-y">
					{#each m.stops as s, i (s.id)}
						{@const name = stopName(s.body)}
						{@const c = stops[i]}
						<li class="flex items-start gap-3 py-5">
							<Checkbox bind:checked={c.on} class="mt-1" aria-label="Include {name.title}" />
							<div class={cn('grid min-w-0 flex-1 gap-3', !c.on && 'opacity-50')}>
								<div>
									<p class="leading-6 font-medium">
										{name.phase ? `${name.phase}: ` : ''}{name.title}
									</p>
									{#if s.steps.length}
										<label
											class="mt-1 inline-flex items-center gap-2 text-sm text-muted-foreground"
										>
											<Checkbox bind:checked={c.steps} disabled={!c.on} />
											with its {s.steps.length}
											{s.steps.length === 1 ? 'step' : 'steps'}
										</label>
									{/if}
								</div>
								{#if c.on}
									<Textarea
										bind:value={c.note}
										maxlength={3000}
										class="min-h-11"
										aria-label="About {name.title}"
										placeholder="Why it matters, or what helped (optional; links work)"
									/>
								{/if}
							</div>
						</li>
					{/each}
				</ol>
			</Section>

			{#if groups.length || m.decisions.length}
				<div class="grid gap-8">
					<div>
						<h2 class="text-lg font-semibold">Add more from the project?</h2>
						<p class="mt-1 text-muted-foreground">
							All of this stays private unless you tick it. Sticky notes are never published.
						</p>
					</div>
					{#each groups as g (g.title)}
						<Section title={g.title} count={g.items.length}>
							<ul class="grid gap-0.5">
								{#each g.items as n (n.id)}
									{@render pick(
										noteLabel(n.body),
										notes.includes(n.id),
										(on) => (notes = toggle(notes, n.id, on))
									)}
								{/each}
							</ul>
						</Section>
					{/each}
					{#if m.decisions.length}
						<Section title="Decisions, with the reason" count={m.decisions.length}>
							<ul class="grid gap-0.5">
								{#each m.decisions as d (d.id)}
									{@render pick(
										d.title,
										decisions.includes(d.id),
										(on) => (decisions = toggle(decisions, d.id, on))
									)}
								{/each}
							</ul>
						</Section>
					{/if}
				</div>
			{/if}

			<div
				class="sticky bottom-0 -mx-2 flex items-center justify-end gap-4 border-t bg-background/95 px-2 py-4 backdrop-blur"
			>
				{#if form?.publishError}
					<p class="mr-auto text-sm text-destructive" role="alert">{form.publishError}</p>
				{/if}
				<SubmitButton>See the page</SubmitButton>
			</div>
		</Form>
	</div>
{:else}
	<EmptyState
		icon={Milestone}
		title="No roadmap to publish"
		description="This project has no stops yet. Make its roadmap first."
	>
		<Button class="mt-4" href="{resolve('/(app)/roadmap/edit')}?project={m.thread.id}">
			Make a roadmap
		</Button>
	</EmptyState>
{/if}
