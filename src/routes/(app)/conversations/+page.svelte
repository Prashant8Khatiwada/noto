<script lang="ts">
	// Paste a chat with an AI → choose what to do with it → check the draft → save.
	// With an API key Noto asks the model; without one, the user copies a prompt
	// and pastes the answer back. Both end in the same draft.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { askAi } from '#lib/components/ai/ask.js';
	import DraftRow from '#lib/components/conversations/DraftRow.svelte';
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
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		CONVERSATION_ACTIONS,
		MAX_CONVERSATION,
		promptToCopy,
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
	let action = $state<ConversationActionId>('project');
	let custom = $state('');
	let answer = $state('');
	let working = $state(false);

	// the draft being checked; null while still choosing
	let draft = $state<Omit<Draft, 'lines'> | null>(null);
	let rows = $state<Row[]>([]);
	let target = $state('new');
	let keepOriginal = $state(true);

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
	const payload = $derived(
		JSON.stringify({
			target,
			draft: {
				...draft,
				lines: kept.map(({ type, text, day, steps }) => ({ type, text, day, steps }))
			},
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
		else target = action === 'project' ? 'new' : '';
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
			toast.success('Prompt copied. Paste it into ChatGPT, Claude or Gemini.');
		} catch {
			toast.error('Your browser did not allow copying.');
		}
	}

	function useAnswer() {
		const d = readAnswer(answer);
		if (d) show(d);
		else toast.error('That answer is not in the right format. Copy the whole code block.');
	}

	// a refresh or a visit to another page and back keeps the paste and the draft
	export const snapshot: Snapshot<string> = {
		capture: () =>
			JSON.stringify({ text, action, custom, answer, draft, rows, target, keepOriginal }),
		restore: (saved) => {
			({ text, action, custom, answer, draft, rows, target, keepOriginal } = JSON.parse(saved) as {
				text: string;
				action: ConversationActionId;
				custom: string;
				answer: string;
				draft: Omit<Draft, 'lines'> | null;
				rows: Row[];
				target: string;
				keepOriginal: boolean;
			});
		}
	};
</script>

<PageHeader
	title={draft ? 'Check before saving' : terms.conversations.label}
	description={draft ? undefined : terms.conversations.hint}
>
	{#snippet actions()}
		{#if draft}
			<Button variant="outline" onclick={() => (draft = null)}>
				<ArrowLeft /> Try another option
			</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if draft}
	<Form action="?/save" class="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<input type="hidden" name="data" value={payload} />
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

		<div class="grid gap-5 lg:sticky lg:top-22">
			<div class="grid gap-1.5">
				<span class="text-sm font-medium">Save to</span>
				<Picker bind:value={target} options={targets} label="Save to" />
			</div>
			{#if target === 'new'}
				<Field label="Name">
					<Input bind:value={draft.title} required maxlength={120} autocomplete="off" />
				</Field>
				<Field label="Description" hint="optional">
					<Textarea bind:value={draft.description} rows={3} maxlength={500} />
				</Field>
				<Field label="Next step" hint="optional">
					<Textarea bind:value={draft.nextStep} rows={2} maxlength={300} />
				</Field>
			{/if}
			<label class="flex items-center gap-2.5 text-sm">
				<Checkbox bind:checked={keepOriginal} /> Keep the original conversation as a file
			</label>
			{#if form?.saveError}<p class="text-xs text-destructive" role="alert">
					{form.saveError}
				</p>{/if}
			<SubmitButton disabled={!kept.length}>
				Save {kept.length}
				{kept.length === 1 ? 'line' : 'lines'}
			</SubmitButton>
		</div>
	</Form>
{:else}
	<div class="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<Field
			label="Conversation"
			errors={tooLong
				? [
						`That is ${text.length.toLocaleString()} characters. The most is ${MAX_CONVERSATION.toLocaleString()}.`
					]
				: undefined}
		>
			<Textarea
				bind:value={text}
				rows={20}
				class="field-sizing-fixed min-h-80"
				placeholder="Paste a chat with ChatGPT, Claude, Gemini or anyone else"
			/>
		</Field>

		<div class="grid gap-5">
			<div class="grid gap-1.5">
				<span id="what" class="text-sm font-medium">What to do with it</span>
				<div
					class="grid gap-0.5 rounded-xl border bg-card p-1 shadow-xs"
					role="radiogroup"
					aria-labelledby="what"
				>
					{#each CONVERSATION_ACTIONS as a (a.id)}
						{@const on = action === a.id}
						<label
							class={cn(
								'flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring/50',
								on ? 'bg-primary/5' : 'hover:bg-muted/50'
							)}
						>
							<input type="radio" name="action" value={a.id} bind:group={action} class="sr-only" />
							<span
								class={cn(
									'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
									on && 'border-primary bg-primary text-primary-foreground'
								)}
							>
								{#if on}<Check class="size-3" />{/if}
							</span>
							<span class="min-w-0">
								<span class="block font-medium">{a.label}</span>
								<span class="block text-xs text-muted-foreground">{a.hint}</span>
							</span>
						</label>
					{/each}
				</div>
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

			{#if data.aiEnabled}
				<Button onclick={run} disabled={!ready || working} aria-busy={working}>
					{#if working}
						<LoaderCircle class="animate-spin" /> Working, up to a few minutes…
					{:else}
						<Sparkles /> Go
					{/if}
				</Button>
			{:else}
				<Button onclick={copyPrompt} disabled={!ready}><Copy /> Copy prompt</Button>
				<Field label="Paste the answer here">
					<Textarea bind:value={answer} rows={4} class="field-sizing-fixed" />
				</Field>
				<Button variant="outline" onclick={useAnswer} disabled={!answer.trim()}>
					Check the answer
				</Button>
				<p class="text-xs text-muted-foreground">
					To skip the copying,
					<a
						href={resolve('/(app)/settings')}
						class="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
					>
						add your own API key
					</a>.
				</p>
			{/if}
		</div>
	</div>
{/if}
