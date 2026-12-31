<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Circle from '@lucide/svelte/icons/circle';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import DateField from '#lib/components/app/DateField.svelte';
	import Fold from '#lib/components/app/Fold.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import { cn } from '#lib/utils.js';
	import { postItem } from './post.js';
	import TextEditor from './TextEditor.svelte';

	type OpenItem = { id: string; type: 'NOTE' | 'TODO' | 'LOOP'; body: string };
	type Props = {
		open?: boolean;
		/** the project it belongs to; its open loops can be ticked as settled */
		threadId?: string | null;
		/** prefilled "What did you decide?" (e.g. from the line being promoted) */
		decision?: string;
		/** the open line being answered: always listed and ticked, even without a project */
		source?: OpenItem | null;
		/** show a project picker (when opened outside a project) */
		chooseProject?: boolean;
	};
	let {
		open = $bindable(false),
		threadId = null,
		decision = '',
		source = null,
		chooseProject = false
	}: Props = $props();
	const projects = $derived((page.data.projects ?? []) as { id: string; title: string }[]);
	let picked = $state('');
	const thread = $derived(chooseProject ? picked || null : threadId);

	let decisionText = $state('');
	let reasoning = $state('');
	let revisit = $state('');
	let more = $state(false);
	let pending = $state(false);
	let errors = $state<Partial<Record<string, string[]>>>({});
	let openItems = $state<OpenItem[]>([]);
	let ticked = $state<string[]>([]);

	// fresh form each time it opens
	$effect(() => {
		if (!open) return;
		untrack(() => {
			decisionText = decision;
			reasoning = '';
			revisit = '';
			more = false;
			errors = {};
			picked = threadId ?? '';
			ticked = source ? [source.id] : [];
		});
	});

	// the project's open loops, which this decision may settle
	$effect(() => {
		if (!open) return;
		const t = thread;
		openItems = source ? [source] : [];
		untrack(() => (ticked = ticked.filter((id) => id === source?.id)));
		if (!t) return;
		const ctrl = new AbortController();
		fetch(`${resolve('/(app)/items/open')}?threadId=${t}`, { signal: ctrl.signal })
			.then((r) => (r.ok ? (r.json() as Promise<OpenItem[]>) : []))
			.then((items) => (openItems = [...openItems, ...items.filter((i) => i.id !== source?.id)]))
			.catch(() => {});
		return () => ctrl.abort();
	});

	async function submit(e: SubmitEvent & { currentTarget: HTMLFormElement }) {
		e.preventDefault();
		pending = true;
		const fd = new FormData(e.currentTarget);
		if (thread) fd.set('threadId', thread);
		const data = await postItem('decide', fd);
		pending = false;
		if (!data) return;
		open = false;
		const closed = Number(data.closed ?? 0);
		const id = String(data.decisionId);
		toast.success(
			closed
				? `Decision recorded. Closed ${closed} open loop${closed === 1 ? '' : 's'}.`
				: 'Decision recorded',
			{
				action: {
					label: 'Open',
					onClick: () => goto(resolve('/(app)/decisions/[id]', { id }))
				}
			}
		);
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content size={openItems.length ? 'xl' : 'lg'}>
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<DecisionIcon class="size-4" /> Record a decision
			</Dialog.Title>
			<Dialog.Description>Kept in your decision log, with your reasons.</Dialog.Description>
		</Dialog.Header>

		<form class="flex min-h-0 flex-col" onsubmit={submit}>
			<Dialog.Body
				class={cn(
					'grid gap-x-10 gap-y-6',
					openItems.length && 'md:grid-cols-[minmax(0,1fr)_20rem]'
				)}
			>
				<div class="grid min-w-0 content-start gap-6">
					<Field label="What did you decide?" errors={errors.decision}>
						<Textarea
							name="decision"
							bind:value={decisionText}
							required
							rows={3}
							placeholder="e.g. Rent near the office, not near the park"
						/>
					</Field>
					<Field label="Why?" errors={errors.reasoning}>
						<TextEditor
							name="reasoning"
							label="Why?"
							bind:value={reasoning}
							rows={6}
							placeholder="Your reasons. Future you will want to know. / for lists"
						/>
					</Field>

					{#if chooseProject && projects.length}
						<Field label="Project" hint="optional">
							<Picker
								bind:value={picked}
								options={[
									{ value: '', label: 'No project' },
									...projects.map((p) => ({ value: p.id, label: p.title }))
								]}
							/>
						</Field>
					{/if}
				</div>

				{#if openItems.length}
					<fieldset class="min-w-0">
						<legend class="text-sm font-medium">This settles</legend>
						<p class="mt-1 mb-3 text-xs text-muted-foreground">
							Ticked ones close and link to this decision.
						</p>
						<!-- its own scroll: a project can have many -->
						<div class="-mx-2 grid gap-0.5 md:max-h-80 md:overflow-y-auto">
							{#each openItems as item (item.id)}
								<label
									class="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
								>
									<Checkbox
										name="closes"
										value={item.id}
										class="mt-0.5"
										bind:checked={
											() => ticked.includes(item.id),
											(on) =>
												(ticked = on ? [...ticked, item.id] : ticked.filter((id) => id !== item.id))
										}
									/>
									{#if item.type === 'LOOP'}
										<CircleHelp class="mt-0.5 size-3.5 shrink-0 text-warning" />
									{:else}
										<Circle class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
									{/if}
									<span class="min-w-0">{item.body}</span>
								</label>
							{/each}
						</div>
					</fieldset>
				{/if}

				<div class="col-span-full">
					<button
						type="button"
						class="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
						aria-expanded={more}
						onclick={() => (more = !more)}
					>
						<ChevronRight
							class="size-4 transition-transform duration-250 {more ? 'rotate-90' : ''}"
						/>
						More: title, rejected options, revisit date
					</button>
					<Fold open={more} class="grid gap-5 pt-4 sm:grid-cols-2">
						<Field
							label="Short title"
							hint="optional; taken from the decision if empty"
							errors={errors.title}
						>
							<Input name="title" placeholder="e.g. Where to live" />
						</Field>
						<Field label="Rejected options" hint="optional" errors={errors.alternatives}>
							<Textarea
								name="alternatives"
								rows={2}
								placeholder="What else did you consider, and why not?"
							/>
						</Field>
						<Field label="Context" hint="optional" errors={errors.context}>
							<Textarea name="context" rows={2} placeholder="What was the situation?" />
						</Field>
						<Field
							label="Revisit on"
							hint="optional: it shows on Today then"
							errors={errors.revisitAt}
						>
							<DateField name="revisitAt" bind:value={revisit} />
						</Field>
					</Fold>
				</div>
			</Dialog.Body>

			<Dialog.Footer class="mt-0">
				<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
				<Button type="submit" disabled={pending}>
					{#if pending}<LoaderCircle class="animate-spin" />{/if}
					Record decision
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
