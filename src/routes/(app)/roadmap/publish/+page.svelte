<script lang="ts">
	// Publishing: this is the page readers get, and it's written right where it stands.
	// What isn't on it stays private; the card beside it is all there is to set.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import Message from '#lib/components/app/Message.svelte';
	import { categoryOptions } from '#lib/categories.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { guardUnsaved } from '#lib/components/app/unsaved.svelte.js';
	import RichText from '#lib/components/editor/RichText.svelte';
	import LongText from '#lib/components/reader/LongText.svelte';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import SpineEnd from '#lib/components/share/SpineEnd.svelte';
	import SpineStop from '#lib/components/share/SpineStop.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { choicesSchema, makePage, type RoadPage } from '#lib/published.js';
	import { questions } from '#lib/quiz.js';
	import { noteLabel } from '#lib/reference.js';
	import type { Stop } from '#lib/roadmap.js';
	import { dayLabel } from '#lib/utils/day.js';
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
			category: c?.category ?? data.material.thread.category,
			dates: c?.dates ?? false,
			stops: data.material.stops.map((s) => {
				const was = c?.stops.find((x) => x.id === s.id);
				// the road itself is what gets published, so its stops start on the page
				return {
					id: s.id,
					quiz: was?.quiz ?? true,
					on: was?.on ?? true,
					steps: was?.steps ?? true,
					note: was?.note ?? s.note
				};
			}),
			notes: c?.notes ?? [],
			decisions: c?.decisions ?? [],
			// what's public already is only listed once its author says so
			listed: c?.listed ?? (data.state.slug ? data.state.listed : true)
		};
	});
	let title = $state(start.title);
	let author = $state(start.author);
	let intro = $state(start.intro);
	let category = $state<string>(start.category);
	let dates = $state(start.dates);
	let stops = $state(start.stops);
	let notes = $state<string[]>(start.notes);
	let decisions = $state<string[]>(start.decisions);
	let listed = $state(start.listed);
	const payload = $derived(
		JSON.stringify({
			title,
			author,
			intro,
			category,
			dates,
			// written nowhere else: the page of the stop itself, also after it changes there
			stops: stops.map((s, i) => ({ ...s, note: s.note === m.stops[i]?.note ? null : s.note })),
			notes,
			decisions,
			listed
		})
	);

	// the page as it will be: made here the same way as on the server
	const choices = $derived(choicesSchema.safeParse(JSON.parse(payload)).data);
	const seen = $derived(choices ? JSON.stringify(makePage(m, choices)) : '');
	/** Readers get something else than what's here: written here, or the project moved on. */
	const changed = $derived(!!live && (seen !== data.state.live || listed !== data.state.listed));
	/** One stop as readers get it, also while it's off the page. */
	const shown = $derived<RoadPage['stops']>(
		makePage(m, {
			title,
			author,
			intro,
			dates,
			stops: stops.map((s) => ({ ...s, on: true })),
			notes: [],
			decisions: []
		}).stops
	);
	const drawn = $derived<Stop[]>(
		shown.flatMap((s, i) =>
			stops[i].on
				? {
						id: `stop-${i + 1}`,
						body: s.title,
						label: s.phase,
						icon: s.icon,
						day: s.day,
						done: false,
						steps: s.steps.map((_, k) => ({ id: `${i}-${k}`, done: false })),
						place: i,
						closed: null
					}
				: []
		)
	);
	const parts = (i: number) => m.stops[i].parts.filter((p) => p.kind !== 'LINK').length;
	/** A note as readers get it: without its tags. */
	const asRead = (id: string) =>
		makePage(m, { title, author, intro, dates, stops: [], notes: [id], decisions: [] }).notes[0] ??
		'';
	/** Its number on the road, counting only what's on the page. */
	const numbers = $derived.by(() => {
		let n = 0;
		return stops.map((s) => (s.on ? ++n : 0));
	});
	const onPage = $derived({
		notes: m.notes.filter((n) => notes.includes(n.id)),
		decisions: m.decisions.filter((d) => decisions.includes(d.id))
	});
	const left = $derived({
		notes: m.notes.filter((n) => !notes.includes(n.id)),
		decisions: m.decisions.filter((d) => !decisions.includes(d.id))
	});

	let saved = $state(untrack(() => payload));
	const guard = guardUnsaved(() => payload !== saved, 'What you wrote on this page is lost.');
	$effect(() => {
		if (form?.publishError) guard.leaving = false;
		if (!form || !('published' in form)) return;
		untrack(() => {
			saved = payload;
			toast.success('It’s public. Copy the link and share it.');
		});
	});

	let publishing = $state<HTMLButtonElement>();
	async function publish() {
		const yes = await confirm({
			title: live ? 'Publish the changes?' : 'Publish this page?',
			description: 'Anyone with the link can read what you see here, and add a copy to their own.',
			confirmLabel: 'Publish'
		});
		if (yes) publishing?.form?.requestSubmit(publishing);
	}

	let copied = $state(false);
	async function copy() {
		if (!live) return;
		await navigator.clipboard.writeText(live);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
	const go = (id: string) =>
		document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	const bare =
		'block field-sizing-content w-full resize-none rounded-md bg-transparent outline-none placeholder:text-muted-foreground/60 hover:bg-card focus:bg-card -mx-2 px-2 py-1';
</script>

<svelte:head><title>Publish {m.thread.title} · Sketchroad</title></svelte:head>

{#snippet take(label: string, run: () => void)}
	<Button
		variant="ghost"
		size="icon-sm"
		class="shrink-0 text-muted-foreground"
		aria-label="Take off the page: {label}"
		title="Take off the page"
		onclick={run}
	>
		<X />
	</Button>
{/snippet}
{#snippet offer(label: string, items: { id: string; label: string }[], run: (id: string) => void)}
	{#if items.length}
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props }: { props: Record<string, unknown> })}
					<Button {...props} variant="outline"><Plus /> {label}</Button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="start" class="max-h-80 w-88">
				{#each items as i (i.id)}
					<DropdownMenu.Item onSelect={() => run(i.id)}>
						<span class="truncate">{i.label}</span>
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	{/if}
{/snippet}

{#if m.stops.length}
	<div class="mx-auto max-w-6xl" data-reading>
		<header class="max-w-3xl">
			<p class="font-hand text-xl leading-7 text-primary">A roadmap by {author.trim() || '…'}</p>
			<h1 class="sr-only">Publish {m.thread.title}</h1>
			<textarea
				bind:value={title}
				rows={1}
				maxlength={120}
				aria-label="Title"
				placeholder="Give it a title"
				class="{bare} mt-1 text-4xl leading-tight font-semibold tracking-tight sm:text-5xl sm:leading-14"
				onkeydown={(e) => e.key === 'Enter' && e.preventDefault()}></textarea>
			<div class="-mx-2 mt-4 rounded-md focus-within:bg-card hover:bg-card">
				<RichText
					bind:value={intro}
					label="Introduction"
					enterSaves={false}
					placeholder="Who is this for, and where does it lead? A few sentences make people stay."
					class="min-h-16 px-2 py-1 text-lg leading-8 text-muted-foreground"
				/>
			</div>
		</header>

		<div class="mt-12 mb-16">
			<RoadMap stops={drawn} goal={title} today={data.today} plan onselect={go} />
		</div>

		<div class="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
			<div class="min-w-0">
				<ol>
					{#each shown as s, i (stops[i].id)}
						{@const c = stops[i]}
						<SpineStop id="stop-{i + 1}" number={numbers[i]} off={!c.on} label={s.title}>
							{#if c.on}
								<div class="flex items-start gap-3">
									<div class="min-w-0 flex-1">
										{#if s.phase || s.day}
											<p class="font-hand text-lg leading-6 text-primary">
												{[s.phase, s.day && dayLabel(s.day, data.today)].filter(Boolean).join(', ')}
											</p>
										{/if}
										<h2
											class="text-2xl leading-8 font-semibold tracking-tight text-pretty {s.phase ||
											s.day
												? ''
												: 'pt-1.5'}"
										>
											{s.title}
										</h2>
									</div>
									<Button
										variant="ghost"
										size="sm"
										class="text-muted-foreground"
										aria-label="Hide {s.title}"
										onclick={() => (c.on = false)}
									>
										<EyeOff /> Hide
									</Button>
								</div>
								<div class="-mx-2 mt-2 rounded-md focus-within:bg-card hover:bg-card">
									<RichText
										bind:value={c.note}
										label="About {s.title}"
										placeholder="Why it matters, what helped…"
										enterSaves={false}
										class="max-h-[60dvh] overflow-y-auto px-2 py-1 text-base leading-7"
									/>
								</div>
								{#if s.steps.length}
									<ul class="mt-3 grid gap-1">
										{#each s.steps as step, k (k)}
											<li
												class="flex items-start gap-3 leading-7 {s.more?.[k]?.level === 2
													? 'pl-7'
													: ''}"
											>
												<span
													class="mt-1.5 size-4 shrink-0 rounded-[4px] border border-input"
													aria-hidden="true"
												></span>
												<div class="min-w-0">
													<Markdown text={step} plainTags />
													{#if s.more?.[k]?.note}
														<LongText
															text={s.more[k].note}
															plainTags
															class="text-sm leading-6 text-muted-foreground"
														/>
													{/if}
												</div>
											</li>
										{/each}
									</ul>
								{/if}
								{#if parts(i)}
									<Button
										variant="ghost"
										size="sm"
										class="mt-1 -ml-2.5 text-muted-foreground"
										onclick={() => (c.steps = !c.steps)}
									>
										{#if c.steps}<EyeOff /> Hide its steps{:else}<Eye /> Show its {parts(i)}
											{parts(i) === 1 ? 'step' : 'steps'}{/if}
									</Button>
								{/if}
								{#if m.stops[i].quiz}
									<div class="mt-3 flex items-center gap-2 text-muted-foreground">
										<ListChecks class="size-4 shrink-0" aria-hidden="true" />
										<span class={c.quiz ? '' : 'line-through'}>
											A quiz with {questions(m.stops[i].quiz.questions.length)}
										</span>
										<Button variant="ghost" size="sm" onclick={() => (c.quiz = !c.quiz)}>
											{#if c.quiz}<EyeOff /> Leave it out{:else}<Eye /> Put it on{/if}
										</Button>
									</div>
								{/if}
								{#if s.links.length}
									<ul class="mt-2 flex flex-wrap gap-x-6 gap-y-1">
										{#each s.links as l (l.url)}
											<li class="min-w-0">
												<!-- eslint-disable svelte/no-navigation-without-resolve -- another site -->
												<a
													href={l.url}
													target="_blank"
													rel="noopener noreferrer nofollow"
													class="break-words text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
												>
													{l.label}
												</a>
												<!-- eslint-enable svelte/no-navigation-without-resolve -->
											</li>
										{/each}
									</ul>
								{/if}
							{:else}
								<div class="flex items-center gap-3 text-muted-foreground">
									<p class="min-w-0 flex-1 truncate">{s.title}</p>
									<span class="text-sm">Only you see this</span>
									<Button
										variant="ghost"
										size="sm"
										aria-label="Show {s.title}"
										onclick={() => (c.on = true)}
									>
										<Eye /> Show
									</Button>
								</div>
							{/if}
						</SpineStop>
					{/each}
				</ol>
				<SpineEnd goal={title} />

				{#if m.decisions.length}
					<section class="mt-20">
						<h2 class="text-2xl font-semibold tracking-tight">
							What {author.trim() || 'you'} decided, and why
						</h2>
						<div class="mt-6 grid gap-8">
							{#each onPage.decisions as d (d.id)}
								<div class="flex items-start gap-3">
									<div class="min-w-0 flex-1">
										<h3 class="text-lg font-semibold">{d.title}</h3>
										<Markdown text={d.decision} plainTags class="mt-2 leading-7" />
										<Markdown
											text={d.reasoning}
											plainTags
											class="mt-2 leading-7 text-muted-foreground"
										/>
									</div>
									{@render take(d.title, () => (decisions = decisions.filter((x) => x !== d.id)))}
								</div>
							{/each}
						</div>
						<div class="mt-4">
							{@render offer(
								'Add a decision',
								left.decisions.map((d) => ({ id: d.id, label: d.title })),
								(id) => (decisions = [...decisions, id])
							)}
						</div>
					</section>
				{/if}
				{#if m.notes.length}
					<section class="mt-20">
						<h2 class="text-2xl font-semibold tracking-tight">Worth keeping</h2>
						<div class="mt-6 grid gap-8">
							{#each onPage.notes as n (n.id)}
								<div class="flex items-start gap-3">
									<LongText text={asRead(n.id)} plainTags class="min-w-0 flex-1 leading-7" />
									{@render take(noteLabel(n.body), () => (notes = notes.filter((x) => x !== n.id)))}
								</div>
							{/each}
						</div>
						<div class="mt-4">
							{@render offer(
								'Add a note',
								left.notes.map((n) => ({ id: n.id, label: noteLabel(n.body) })),
								(id) => (notes = [...notes, id])
							)}
						</div>
					</section>
				{/if}
			</div>

			<aside class="grid gap-3 max-lg:order-first lg:sticky lg:top-22">
				<Form
					action="?/publish&project={m.thread.id}"
					class="grid gap-5 rounded-2xl border bg-card p-6"
					onsubmit={(e: SubmitEvent) => {
						// the preview is another page; publishing stays on this one
						if (e.submitter !== publishing) guard.leaving = true;
					}}
				>
					<input type="hidden" name="data" value={payload} />
					<input type="hidden" name="seen" value={seen} />
					<div>
						<p class="font-hand text-2xl leading-8">
							{!live ? 'Not public yet' : changed ? 'Public, with changes' : 'Public'}
						</p>
						<p class="mt-1 text-sm leading-6 text-muted-foreground">
							{#if !live}
								This is the page readers will see. Write on it.
							{:else if changed}
								Readers still get the page as you last published it.
							{:else}
								This is what readers get.
							{/if}
						</p>
					</div>
					<Field label="Your public name">
						<Input
							bind:value={author}
							maxlength={60}
							autocomplete="off"
							placeholder="The name readers see"
						/>
					</Field>
					<div class="grid gap-1.5">
						<span class="text-sm font-medium">Category</span>
						<Picker bind:value={category} label="Category" options={categoryOptions} />
					</div>
					<label class="flex items-center justify-between gap-3 text-sm font-medium">
						Show the dates <Switch bind:checked={dates} />
					</label>
					<div>
						<label class="flex items-center justify-between gap-3 text-sm font-medium">
							Show it in Explore <Switch bind:checked={listed} />
						</label>
						<p class="mt-1 pr-12 text-sm leading-6 text-muted-foreground">
							{#if data.state.hidden}
								Several people reported it, so Explore doesn’t show it.
							{:else if listed}
								Everyone can come across it there.
							{:else}
								Only people with the link find it.
							{/if}
						</p>
					</div>
					{#if form?.publishError}
						<p class="text-sm text-destructive" role="alert">{form.publishError}</p>
					{/if}
					<div class="grid gap-2">
						{#if !live || changed}
							<Button onclick={publish}>{live ? 'Publish changes' : 'Publish'}</Button>
						{/if}
						<button bind:this={publishing} type="submit" hidden aria-hidden="true" tabindex={-1}
						></button>
						<SubmitButton variant="outline" formaction="?/save&project={m.thread.id}">
							Preview as a reader
						</SubmitButton>
					</div>
				</Form>
				{#if live}
					<figure class="mt-2">
						<!-- the size keeps the page from jumping; the version loads it again once republished -->
						<img
							src="{live}/picture.png?v={data.state.version}"
							alt="The road, as it shows with a link to it"
							width="1200"
							height="630"
							class="h-auto w-full rounded-xl border"
						/>
						<figcaption
							class="mt-2 flex items-center justify-between gap-2 px-2 text-sm text-muted-foreground"
						>
							Shown with the link
							<Button
								variant="ghost"
								size="sm"
								href="{live}/picture.png"
								download="{data.state.slug}.png"
							>
								<Download /> Save picture
							</Button>
						</figcaption>
					</figure>
					<div class="flex flex-wrap items-center gap-1 px-2">
						<Button variant="ghost" size="sm" onclick={copy}>
							{#if copied}<Check /> Copied{:else}<Copy /> Copy link{/if}
						</Button>
						<Button variant="ghost" size="sm" href={live} target="_blank">Open it</Button>
						<ConfirmAction
							action="?/unpublish&project={m.thread.id}"
							label="Unpublish"
							question="Take this page offline?"
							description="Its address stops working at once. What you wrote here is kept, and so are copies people made."
							confirmLabel="Unpublish"
							success="It’s not public any more"
						/>
					</div>
				{/if}
			</aside>
		</div>
	</div>
{:else}
	<Message
		title="No roadmap to publish"
		description="This project has no stops yet. Make its roadmap first."
	>
		<Button href="{resolve('/(app)/roadmap/edit')}?project={m.thread.id}">Make a roadmap</Button>
	</Message>
{/if}
