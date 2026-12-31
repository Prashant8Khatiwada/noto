<script lang="ts">
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import History from '@lucide/svelte/icons/history';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import X from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import Section from '#lib/components/app/Section.svelte';
	import DecisionDialog from '#lib/components/items/DecisionDialog.svelte';
	import { postItem } from '#lib/components/items/post.js';
	import { askAi } from './ask.js';

	// Optional AI help on a project page. It only suggests; every change is the user's click.
	let { threadId }: { threadId: string } = $props();

	type Suggestion = {
		id: string;
		kind: 'DECISION' | 'LOOP';
		decision: string;
		reason: string;
		body: string;
	};

	let summary = $state<string[] | null>(null);
	let suggestions = $state<Suggestion[] | null>(null);
	let loading = $state<'summary' | 'spot' | null>(null);
	let deciding = $state<Suggestion | null>(null);
	let dialogOpen = $state(false);

	async function whereWasI() {
		loading = 'summary';
		const res = await askAi<{ lines: string[] }>(resolve('/(app)/ai/summary'), { threadId });
		loading = null;
		if (res) summary = res.lines;
	}

	async function spot() {
		loading = 'spot';
		const res = await askAi<{ suggestions: Suggestion[] }>(resolve('/(app)/ai/spot'), {
			threadId
		});
		loading = null;
		if (!res) return;
		suggestions = res.suggestions;
		if (!res.suggestions.length)
			toast.info('Nothing in your notes looks like a decision or question.');
	}

	const dismiss = (id: string) => (suggestions = suggestions?.filter((s) => s.id !== id) ?? null);

	async function makeQuestion(s: Suggestion) {
		if (await postItem('convert', { id: s.id, type: 'LOOP' }, 'Now an open question'))
			dismiss(s.id);
	}
</script>

<Section title="Catch up">
	{#snippet action()}
		<Sparkles class="size-4 text-primary" aria-label="AI" />
	{/snippet}
	<div class="grid gap-2">
		<Button variant="outline" class="justify-start" disabled={loading !== null} onclick={whereWasI}>
			{#if loading === 'summary'}<LoaderCircle class="animate-spin" />{:else}<History />{/if}
			Where was I?
		</Button>
		<Button variant="outline" class="justify-start" disabled={loading !== null} onclick={spot}>
			{#if loading === 'spot'}<LoaderCircle class="animate-spin" />{:else}<DecisionIcon />{/if}
			Spot decisions in my notes
		</Button>
	</div>

	{#if summary}
		<div class="mt-3 rounded-xl border bg-card p-4 text-sm shadow-xs">
			<div class="mb-2 flex items-center justify-between">
				<p class="text-xs font-medium text-muted-foreground">Where you are</p>
				<Button
					variant="ghost"
					size="icon-xs"
					class="text-muted-foreground"
					aria-label="Close summary"
					onclick={() => (summary = null)}
				>
					<X />
				</Button>
			</div>
			<ol class="grid gap-2">
				{#each summary as line, i (i)}<li class="leading-6">{line}</li>{/each}
			</ol>
		</div>
	{/if}

	{#if suggestions?.length}
		<ul class="mt-3 grid gap-2" aria-label="Suggestions">
			{#each suggestions as s (s.id)}
				<li class="rounded-xl border bg-card p-3 text-sm shadow-xs">
					<p class="line-clamp-3 leading-6">{s.body}</p>
					<p class="mt-1 text-xs text-muted-foreground">
						{s.kind === 'DECISION' ? 'Looks like a decision' : 'Looks like an open question'}:
						{s.reason}
					</p>
					<div class="mt-2 flex flex-wrap gap-1.5">
						{#if s.kind === 'DECISION'}
							<Button
								size="sm"
								variant="outline"
								onclick={() => {
									deciding = s;
									dialogOpen = true;
								}}
							>
								<DecisionIcon /> Record it
							</Button>
						{:else}
							<Button size="sm" variant="outline" onclick={() => makeQuestion(s)}>
								<CircleHelp /> Make it a question
							</Button>
						{/if}
						<Button size="sm" variant="ghost" onclick={() => dismiss(s.id)}>Not really</Button>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</Section>

<DecisionDialog
	bind:open={dialogOpen}
	{threadId}
	decision={deciding?.decision || deciding?.body || ''}
/>
