<script lang="ts">
	// The one thing to do next, as something to do: tick it when it's done and the
	// place is free for the next one. The road's next stop is offered as a start.
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Form from '#lib/components/app/Form.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';

	let { value, suggestion = null }: { value: string | null; suggestion?: string | null } = $props();
	let editing = $state(false);
	let text = $state('');
	// saved or finished: back to showing it
	$effect(() => {
		void value;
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
				</div>
			</Form>
		</div>
	{:else}
		<div class="grid gap-1">
			{#if suggestion}
				<Form action="?/setNextStep" success="Next step saved">
					<input type="hidden" name="nextStep" value={suggestion} />
					<button
						class="flex w-full items-start gap-3 rounded-xl border border-dashed px-4 py-3.5 text-left transition-colors outline-none hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						<CornerDownRight class="mt-1 size-4 shrink-0 text-primary" />
						<span class="min-w-0">
							<span class="block text-[15px] leading-6">{suggestion}</span>
							<span class="mt-0.5 block text-xs text-muted-foreground">
								Next on your roadmap. Click to use it.
							</span>
						</span>
					</button>
				</Form>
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
				{suggestion ? 'Write another' : 'Set the next step'}
			</Button>
		</div>
	{/if}
</Section>
