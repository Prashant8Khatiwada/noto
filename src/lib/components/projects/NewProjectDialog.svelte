<script lang="ts">
	// New project: a name, an optional description, and a starting point.
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import FilePlus from '@lucide/svelte/icons/file-plus';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { PROJECT_TEMPLATES } from '#lib/templates.js';
	import { cn } from '#lib/utils.js';

	type Props = { open: boolean; errors?: string[]; title?: string };
	let { open = $bindable(), errors, title = '' }: Props = $props();

	let template = $state('');
	const choices = [
		{ id: '', label: 'Blank', hint: 'Start empty' },
		...PROJECT_TEMPLATES.map((t) => ({ id: t.id, label: t.label, hint: t.hint }))
	];
	const chosen = $derived(PROJECT_TEMPLATES.find((t) => t.id === template));
</script>

<Dialog.Root bind:open>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>New project</Dialog.Title>
			<Dialog.Description>
				Anything you'll come back to over days or weeks: a move, a course, a job search.
			</Dialog.Description>
		</Dialog.Header>
		<Form id="new-project" action="?/create" class="grid gap-5">
			<Field label="Name" {errors}>
				<Input
					name="title"
					required
					maxlength={120}
					value={title}
					placeholder="e.g. Move to Berlin"
					autocomplete="off"
				/>
			</Field>
			<Field label="Description" hint="optional">
				<Textarea name="description" rows={2} maxlength={500} placeholder="What is it about?" />
			</Field>
			<fieldset class="grid gap-2">
				<legend class="mb-2 text-sm font-medium">Start from</legend>
				<input type="hidden" name="template" value={template} />
				<div class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Start from">
					{#each choices as c (c.id)}
						{@const on = template === c.id}
						<button
							type="button"
							role="radio"
							aria-checked={on}
							onclick={() => (template = c.id)}
							class={cn(
								'flex items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors',
								on ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'hover:bg-muted/50'
							)}
						>
							<span
								class={cn(
									'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border',
									on && 'border-primary bg-primary text-primary-foreground'
								)}
							>
								{#if on}<Check class="size-3" />{/if}
							</span>
							<span class="min-w-0">
								<span class="block font-medium">{c.label}</span>
								<span class="block text-xs text-muted-foreground">{c.hint}</span>
							</span>
						</button>
					{/each}
				</div>
				{#if chosen}
					<p class="mt-1 text-xs text-muted-foreground">
						Adds a next step (“{chosen.nextStep}”) and a few starter lines. Change or delete them
						any time.
					</p>
				{/if}
				<a
					href={resolve('/(app)/conversations')}
					class="mt-1 w-fit text-xs text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
				>
					Or start from a conversation with an AI
				</a>
			</fieldset>
		</Form>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
			<SubmitButton form="new-project"><FilePlus /> Create project</SubmitButton>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
