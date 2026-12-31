<script lang="ts">
	// Paste a chat → choose what should come out → check it, with the road already
	// drawn → save. With an API key Sketchroad asks the model; without one, the user takes
	// a ready-made prompt to their own AI and brings the answer back. Same draft.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import FileText from '@lucide/svelte/icons/file-text';
	import GraduationCap from '@lucide/svelte/icons/graduation-cap';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
	import Link from '@lucide/svelte/icons/link';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import X from '@lucide/svelte/icons/x';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { inOrder } from '#lib/roadmap.js';
	import { onMount, tick } from 'svelte';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { askAi } from '#lib/components/ai/ask.js';
	import DraftRow from '#lib/components/conversations/DraftRow.svelte';
	import Choice from '#lib/components/app/Choice.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		CONVERSATION_ACTIONS,
		MAX_CONVERSATION,
		promptToCopy,
		answerIn,
		promptToRepair,
		readAnswer,
		type ConversationActionId,
		type Draft,
		type DraftLine
	} from '#lib/conversations.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps, Snapshot } from './$types';

	let { data, form }: PageProps = $props();

	type Row = DraftLine & { id: number; keep: boolean };

	let text = $state('');
	let action = $state<ConversationActionId>('roadmap');
	let custom = $state('');
	let answer = $state('');
	let working = $state(false);
	// without a key: the prompt is copied and we're waiting for the answer
	let waiting = $state(false);

	const icons: Record<ConversationActionId, typeof RoadmapIcon> = {
		roadmap: RoadmapIcon,
		project: ProjectsIcon,
		summary: FileText,
		tasks: ListChecks,
		questions: CircleHelp,
		study: GraduationCap,
		links: Link,
		custom: PenLine
	};
	const assistants = [
		{ name: 'ChatGPT', href: 'https://chatgpt.com/' },
		{ name: 'Claude', href: 'https://claude.ai/new' },
		{ name: 'Gemini', href: 'https://gemini.google.com/app' }
	];
	const words = $derived(text.trim() ? text.trim().split(/\s+/).length : 0);
	// the draft being checked; null while still choosing
	let draft = $state<Omit<Draft, 'lines'> | null>(null);
	let rows = $state<Row[]>([]);
	let target = $state('new');
	let keepOriginal = $state(true);
	// the to-dos become the project's roadmap
	let road = $state(false);

	const tooLong = $derived(text.length > MAX_CONVERSATION);
	const ready = $derived(!!text.trim() && !tooLong && (action !== 'custom' || !!custom.trim()));
	const kept = $derived(rows.filter((r) => r.keep));
	const groups = $derived(
		(
			[
				['TODO', 'To-dos'],
				['LOOP', 'Questions'],
				['NOTE', 'Notes']
			] as const
		)
			.map(([type, title]) => ({ title, rows: rows.filter((r) => r.type === type) }))
			.filter((g) => g.rows.length)
	);
	const targets = $derived([
		{ value: 'new', label: 'A new project' },
		{ value: '', label: 'No project' },
		...data.projects.map((p) => ({ value: p.id, label: p.title }))
	]);
	const stage = $derived(draft ? 3 : text.trim() ? 2 : 1);

	// pasted into the box on Today or on a project: carry on from there
	onMount(() => {
		if (!ui.conversation) return;
		draft = null;
		answer = '';
		waiting = false;
		takeText(ui.conversation);
		ui.conversation = '';
	});
	/** An answer to our own prompt, pasted where the chat goes, is the draft already. */
	function takeText(t: string) {
		const read = answerIn(t);
		if (read) {
			answer = t;
			open(read);
		} else text = t;
	}
	// the draft's to-dos as the road they will be
	const preview = $derived(
		inOrder(
			kept
				.filter((r) => r.type === 'TODO')
				.map((r) => ({
					id: `${r.id}`,
					body: r.text,
					day: r.day || null,
					done: false,
					steps: r.steps
						.filter((s) => s.trim())
						.map((_, i) => ({ id: `${r.id}-${i}`, done: false })),
					place: r.id,
					closed: null
				}))
		)
	);
	const goal = $derived(
		(target === 'new' ? draft?.title : data.projects.find((p) => p.id === target)?.title) ||
			draft?.title ||
			'Your goal'
	);

	const payload = $derived(
		JSON.stringify({
			target,
			draft: {
				...draft,
				lines: kept.map(({ type, text, day, steps }) => ({ type, text, day, steps }))
			},
			road: road && !!target,
			conversation: keepOriginal ? text : ''
		})
	);

	function show(d: Draft) {
		if (!d.lines.length) {
			toast.info('Nothing in the conversation fits that option. Try another one.');
			return;
		}
		const { lines, ...rest } = d;
		draft = rest;
		rows = lines.map((l, id) => ({ ...l, id, keep: true }));
		// opened from a project's Reference tab: into that project
		const from = page.url.searchParams.get('project');
		if (from && data.projects.some((p) => p.id === from)) target = from;
		// lines in no project are hard to find again, so a name is enough for a new one
		else target = d.title || action === 'project' ? 'new' : '';
		road = action === 'roadmap';
		waiting = false;
		window.scrollTo({ top: 0 });
	}

	async function run() {
		working = true;
		const res = await askAi<{ draft: Draft }>(resolve('/(app)/ai/conversation'), {
			text,
			action,
			custom
		});
		working = false;
		if (res) show(res.draft);
	}

	async function copyPrompt() {
		try {
			await navigator.clipboard.writeText(promptToCopy(action, custom, data.today, text));
			waiting = true;
		} catch {
			toast.error('Your browser did not allow copying.');
		}
	}

	// pasting the answer is enough; no button needed when it's right
	const wrongAnswer = $derived(!!answer.trim() && !readAnswer(answer));
	function takeAnswer() {
		const read = readAnswer(answer);
		if (read) open(read);
	}
	function open({ draft: d, repaired, cutOff }: NonNullable<ReturnType<typeof readAnswer>>) {
		show(d);
		if (!d.lines.length) return;
		if (cutOff)
			toast.warning(
				'The answer stops in the middle. Everything up to there is here: check the end.'
			);
		else if (repaired) toast.info('The answer had small mistakes in its format. They’re fixed.');
	}
	async function copyRepair() {
		try {
			await navigator.clipboard.writeText(promptToRepair);
			toast.success('Copied. Send it in the same chat.');
		} catch {
			toast.error('Your browser did not allow copying.');
		}
	}

	// a refresh or a visit to another page and back keeps the paste and the draft
	export const snapshot: Snapshot<string> = {
		capture: () =>
			JSON.stringify({ text, action, custom, answer, draft, rows, target, keepOriginal, road }),
		restore: (saved) => {
			({ text, action, custom, answer, draft, rows, target, keepOriginal, road } = JSON.parse(
				saved
			) as {
				text: string;
				action: ConversationActionId;
				custom: string;
				answer: string;
				draft: Omit<Draft, 'lines'> | null;
				rows: Row[];
				target: string;
				keepOriginal: boolean;
				road: boolean;
			});
		}
	};
</script>

<svelte:head>
	{#if !draft}<title>{terms.importChat.label} · Sketchroad</title>{/if}
</svelte:head>

<!-- one word per stage, on the same kind of road as everything else -->
{#snippet stages()}
	<ol class="flex items-center gap-3 text-sm" aria-label="Stages">
		{#each ['Paste', 'Choose', 'Check'] as s, i (s)}
			{@const n = i + 1}
			{#if i}<li
					class={cn('h-0.5 w-10 rounded-full', stage >= n ? 'bg-primary' : 'bg-secondary')}
					aria-hidden="true"
				></li>{/if}
			<li
				class={cn('flex items-center gap-2', stage === n ? 'font-medium' : 'text-muted-foreground')}
				aria-current={stage === n ? 'step' : undefined}
			>
				<span
					class={cn(
						'grid size-6 place-items-center rounded-full border-2 text-xs font-semibold',
						stage > n && 'border-primary bg-primary text-primary-foreground',
						stage === n && 'border-primary text-primary'
					)}
				>
					{#if stage > n}<Check class="size-3.5" />{:else}{n}{/if}
				</span>
				{s}
			</li>
		{/each}
	</ol>
{/snippet}

{#if draft}
	<PageHeader title="Check before saving" tabTitle={terms.importChat.label}>
		{#snippet meta()}{@render stages()}{/snippet}
		{#snippet actions()}
			<Button variant="outline" onclick={() => (draft = null)}>
				<ArrowLeft /> Try another option
			</Button>
		{/snippet}
	</PageHeader>
	<Form action="?/save" class="grid gap-14">
		<input type="hidden" name="data" value={payload} />
		{#if road && target && preview.length}
			<section aria-label="The road">
				<RoadMap stops={preview} {goal} today={data.today} />
			</section>
		{/if}
		<div class="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
			<div class="grid min-w-0 gap-10">
				{#each groups as g (g.title)}
					<Section title={g.title} count={g.rows.length}>
						<List label={g.title}>
							{#each g.rows as r (r.id)}
								<DraftRow bind:line={rows[rows.indexOf(r)]} />
							{/each}
						</List>
					</Section>
				{/each}
			</div>

			<div class="grid gap-6 rounded-2xl border bg-card p-6 lg:sticky lg:top-22">
				<div class="grid gap-1.5">
					<span class="text-sm font-medium">Save to</span>
					<Picker bind:value={target} options={targets} label="Save to" />
					{#if target === ''}
						<p class="text-xs leading-5 text-muted-foreground">
							Notes become sticky notes, the rest goes to Open loops. A roadmap needs a project to
							lead to.
						</p>
					{/if}
				</div>
				{#if target === 'new'}
					<Field label="Where does it lead?" hint="the project's name">
						<Input bind:value={draft.title} required maxlength={120} autocomplete="off" />
					</Field>
					<Field label="Description" hint="optional">
						<Textarea bind:value={draft.description} rows={3} maxlength={500} />
					</Field>
					<Field label="Next step" hint="optional">
						<Textarea bind:value={draft.nextStep} rows={2} maxlength={300} />
					</Field>
				{/if}
				{#if target && preview.length}
					<label class="flex items-start justify-between gap-4 text-sm leading-5">
						<span>
							<span class="block font-medium">Make a roadmap</span>
							<span class="text-muted-foreground">
								The {preview.length} to-dos become its stops, in this order
							</span>
						</span>
						<Switch bind:checked={road} aria-label="Make a roadmap" />
					</label>
				{/if}
				<label class="flex items-start gap-2.5 text-sm leading-5">
					<Checkbox bind:checked={keepOriginal} class="mt-0.5" /> Keep the original conversation as a
					file
				</label>
				{#if form?.saveError}<p class="text-sm text-destructive" role="alert">
						{form.saveError}
					</p>{/if}
				<SubmitButton disabled={!kept.length}>
					Save {kept.length}
					{kept.length === 1 ? 'line' : 'lines'}
				</SubmitButton>
			</div>
		</div>
	</Form>
{:else}
	<div class="mx-auto grid max-w-3xl gap-12 pt-4 md:pt-10">
		<header class="grid justify-items-center gap-4 text-center">
			<h1 class="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
				{terms.importChat.hint}
			</h1>
			<p class="max-w-xl text-base leading-7 text-pretty text-muted-foreground">
				You worked it out with ChatGPT, Claude or Gemini. Bring the chat here and keep what matters:
				a roadmap, a list of to-dos, a summary, or just the links.
			</p>
			<p class="text-sm leading-6 text-muted-foreground">
				Or <a href={resolve('/(app)/connections')} class="font-medium text-primary hover:underline">
					connect ChatGPT or Claude
				</a>, and save it right from the chat.
			</p>
			<div class="mt-2">{@render stages()}</div>
		</header>

		<!-- 1: the chat -->
		<div
			class="overflow-hidden rounded-2xl border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10"
		>
			<textarea
				bind:value={text}
				aria-label="Conversation"
				rows={text.trim() ? 7 : 6}
				class="block w-full resize-none [scrollbar-width:thin] bg-transparent px-6 pt-6 pb-3 text-base leading-7 outline-none placeholder:text-muted-foreground"
				placeholder="Select the whole chat, copy it, and paste it here…"
				onpaste={(e) => {
					const t = e.clipboardData?.getData('text/plain') ?? '';
					if (!text.trim() && answerIn(t)) {
						e.preventDefault();
						takeText(t);
					}
				}}
				oninput={() => (waiting = false)}></textarea>
			<div class="flex min-h-12 items-center gap-4 px-6 pb-3 text-sm text-muted-foreground">
				{#if tooLong}
					<p class="text-destructive" role="alert">
						That is {text.length.toLocaleString()} characters. The most is {MAX_CONVERSATION.toLocaleString()}.
					</p>
				{:else if words}
					<span class="tabular-nums">
						{words.toLocaleString()}
						{words === 1 ? 'word' : 'words'}
					</span>
				{:else}
					<span>It stays private: nothing is saved until you have checked it.</span>
				{/if}
				{#if text}
					<Button
						variant="ghost"
						size="sm"
						class="ml-auto"
						onclick={() => {
							text = '';
							waiting = false;
						}}
					>
						<X /> Clear
					</Button>
				{/if}
			</div>
		</div>

		<!-- 2: what should come out of it -->
		<div
			class={cn('grid gap-5 transition-opacity', !text.trim() && 'opacity-55')}
			role="radiogroup"
			aria-labelledby="what"
		>
			<h2 id="what" class="text-center text-lg font-semibold">What should come out of it?</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				{#each CONVERSATION_ACTIONS as a, i (a.id)}
					{@const on = action === a.id}
					{@const Icon = icons[a.id]}
					<Choice
						name="action"
						value={a.id}
						checked={on}
						onchoose={() => {
							action = a.id;
							waiting = false;
						}}
						class={cn(
							'gap-4 rounded-2xl p-4',
							i === 0 && 'sm:col-span-2 sm:p-6',
							// an even number of small ones, so none is left alone
							i === CONVERSATION_ACTIONS.length - 1 && i % 2 && 'sm:col-span-2'
						)}
					>
						<span
							class={cn(
								'grid shrink-0 place-items-center rounded-xl transition-colors',
								i === 0 ? 'size-13' : 'size-10',
								on ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
							)}
						>
							<Icon class={i === 0 ? 'size-6' : 'size-5'} />
						</span>
						<span class="min-w-0">
							<span class={cn('block font-medium', i === 0 ? 'text-lg' : 'text-[15px]')}>
								{a.label}
							</span>
							<span class="mt-0.5 block text-sm leading-6 text-muted-foreground">{a.hint}</span>
						</span>
					</Choice>
				{/each}
			</div>
			{#if action === 'custom'}
				<Field label="What do you want from it?">
					<Textarea
						bind:value={custom}
						rows={3}
						maxlength={1000}
						placeholder="e.g. List the risks it mentions, one note each"
					/>
				</Field>
			{/if}
		</div>

		<!-- go -->
		{#if data.aiEnabled}
			<Button
				size="lg"
				class="justify-self-center px-10"
				onclick={run}
				disabled={!ready || working}
				aria-busy={working}
			>
				{#if working}
					<LoaderCircle class="animate-spin" /> Working, up to a few minutes…
				{:else}
					<Sparkles /> Go
				{/if}
			</Button>
		{:else if !waiting}
			<div class="grid justify-items-center gap-4 text-center">
				<Button size="lg" class="px-10" onclick={copyPrompt} disabled={!ready}>
					<Copy /> Copy prompt
				</Button>
				<p class="max-w-md text-sm leading-6 text-muted-foreground">
					Your own AI does the sorting: paste the prompt there, bring the answer back. To skip that,
					<a
						href="{resolve('/(app)/settings')}?section=ai"
						class="text-foreground underline decoration-dotted underline-offset-4 hover:text-primary"
					>
						add an API key
					</a>.
				</p>
			</div>
		{:else}
			<section
				class="grid gap-7 rounded-2xl border border-primary/40 bg-card p-6 sm:p-8"
				aria-label="Get the answer"
			>
				<div class="grid gap-3">
					<h2 class="flex items-center gap-3 text-lg font-semibold">
						<Check class="size-5 text-success" /> The prompt is copied
					</h2>
					<p class="text-[15px] leading-7 text-muted-foreground">
						Open your AI, paste it and send. Then copy the whole answer.
					</p>
					<div class="flex flex-wrap gap-2">
						<!-- eslint-disable svelte/no-navigation-without-resolve -- other sites -->
						{#each assistants as a (a.name)}
							<Button variant="outline" href={a.href} target="_blank" rel="noopener noreferrer">
								{a.name}
								<ExternalLink />
							</Button>
						{/each}
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
						<Button variant="outline" onclick={copyPrompt}><Copy /> Copy again</Button>
					</div>
				</div>
				<Field
					label="Paste the answer here"
					errors={wrongAnswer
						? ['There is no plan to read in that. Copy the whole answer, with the code block.']
						: undefined}
				>
					<Textarea
						bind:value={answer}
						rows={4}
						class="field-sizing-fixed"
						placeholder="It opens by itself as soon as the answer is right"
						oninput={() => tick().then(takeAnswer)}
					/>
				</Field>
				{#if wrongAnswer}
					<Button variant="outline" class="-mt-3 justify-self-start" onclick={copyRepair}>
						<Copy /> Copy a message that asks for it again
					</Button>
				{/if}
			</section>
		{/if}
	</div>
{/if}
