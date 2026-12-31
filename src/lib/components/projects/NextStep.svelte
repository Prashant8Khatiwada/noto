<script lang="ts">
	// The one thing to do next, to tick. With a road it's the road's own next line, so a tick
	// here is a tick there and the one after it follows. What you write yourself goes first.
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import { postRoad } from '#lib/components/roadmap/post.js';
	import ReadOrVisit from '#lib/components/reader/ReadOrVisit.svelte';
	import { isQuestion, namesStop, nextOnRoad, type RoadNode } from '#lib/outline.js';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Form from '#lib/components/app/Form.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';

	type Props = {
		value: string | null;
		road?: { id: string; stages: RoadNode[] } | null;
		projectPath: string;
	};
	let { value: written, road = null, projectPath }: Props = $props();
	const next = $derived(road && nextOnRoad(road.stages));
	const value = $derived(written && road && namesStop(road.stages, written) ? null : written);

	let busy = $state(false);
	async function done(step: RoadNode) {
		if (!road) return;
		const path = resolve('/(app)/roadmap/[id]', { id: road.id });
		busy = true;
		if (await postRoad(path, 'tick', { node: step.id, on: '1' }))
			toast.success(`Done: ${step.title}`, {
				action: { label: 'Undo', onClick: () => postRoad(path, 'tick', { node: step.id, on: '0' }) }
			});
		busy = false;
	}
	/** Without one of your own, the road's is there again. */
	async function useRoad(e: MouseEvent) {
		const { form } = e.currentTarget as HTMLButtonElement;
		text = '';
		await tick();
		form?.requestSubmit();
	}
	let editing = $state(false);
	let text = $state('');
	// saved or finished: back to showing it
	$effect(() => {
		void written;
		editing = false;
	});
	function focus(el: HTMLElement) {
		el.querySelector('textarea')?.focus();
	}
</script>

<Section title="Next step">
	{#snippet action()}
		{#if value && !editing}
			<Button
				variant="ghost"
				size="icon-sm"
				class="text-muted-foreground"
				aria-label="Change the next step"
				title="Change the next step"
				onclick={() => {
					text = value;
					editing = true;
				}}
			>
				<Pencil />
			</Button>
		{/if}
	{/snippet}
	{#if value && !editing}
		<Form
			action="?/finishNextStep"
			success="Done. What comes next?"
			class="flex items-start gap-3 rounded-xl border bg-card px-4 py-3.5"
		>
			<button
				class="mt-0.5 size-5 shrink-0 rounded-full border-2 border-primary/70 transition-colors outline-none hover:bg-primary/25 focus-visible:ring-3 focus-visible:ring-ring/50"
				aria-label="Done: {value}"
				title="Done"
			></button>
			<p class="min-w-0 flex-1 text-[15px] leading-6">{value}</p>
		</Form>
	{:else if editing}
		<div {@attach focus}>
			<Form action="?/setNextStep" success="Next step saved" class="grid gap-3">
				<Textarea
					name="nextStep"
					aria-label="Next step"
					bind:value={text}
					rows={2}
					maxlength={300}
					placeholder="What will you do first next time?"
					onkeydown={(e: KeyboardEvent) => {
						if (e.key === 'Enter' && !e.shiftKey) {
							e.preventDefault();
							(e.currentTarget as HTMLTextAreaElement).form?.requestSubmit();
						} else if (e.key === 'Escape') editing = false;
					}}
				/>
				<div class="flex gap-2">
					<SubmitButton size="sm">Save</SubmitButton>
					<Button variant="ghost" size="sm" onclick={() => (editing = false)}>Cancel</Button>
					{#if value && next}
						<Button variant="ghost" size="sm" onclick={useRoad}>Follow the road instead</Button>
					{/if}
				</div>
			</Form>
		</div>
	{:else}
		<div class="grid gap-1">
			{#if next}
				{@const { stop, step } = next}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the project's own path -->
				<div class="flex items-start gap-3 rounded-xl border bg-card px-4 py-3.5" data-reading>
					{#if !isQuestion(step)}
						<button
							type="button"
							disabled={busy}
							onclick={() => done(step)}
							class="mt-0.5 size-5 shrink-0 rounded-full border-2 border-primary/70 transition-colors outline-none hover:bg-primary/25 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
							aria-label="Done: {step.title}"
							title="Done"
						></button>
					{/if}
					<div class="min-w-0 flex-1">
						<p class="text-[15px] leading-6">{step.title}</p>
						{#if step.url}<ReadOrVisit url={step.url} title={step.title} />{/if}
						<p class="mt-1 text-sm leading-6 text-muted-foreground">
							{#if isQuestion(step)}
								<a href="{projectPath}?view=loops" class="font-medium text-primary hover:underline">
									Answer it
								</a>
								·
							{/if}
							<a
								href="{projectPath}?view=roadmap"
								class="underline decoration-dotted underline-offset-4 hover:text-foreground"
							>
								{step === stop ? 'On your roadmap' : `Part of ${stop.title}`}
							</a>
						</p>
					</div>
				</div>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{/if}
			<Button
				variant="ghost"
				size="sm"
				class="justify-self-start text-muted-foreground"
				onclick={() => {
					text = '';
					editing = true;
				}}
			>
				<Pencil />
				{next ? 'Do something else first' : 'Set the next step'}
			</Button>
		</div>
	{/if}
</Section>
