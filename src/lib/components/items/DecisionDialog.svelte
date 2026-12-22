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
	import Scale from '@lucide/svelte/icons/scale';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import { postItem } from './post.js';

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
	<Dialog.Content class="max-h-[90vh] overflow-y-auto sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<Scale class="size-4" /> Record a decision
			</Dialog.Title>
			<Dialog.Description>Kept in your decision log, with your reasons.</Dialog.Description>
		</Dialog.Header>

		<form class="grid gap-4" onsubmit={submit}>
			<Field label="What did you decide?" errors={errors.decision}>
				<Textarea
					name="decision"
					bind:value={decisionText}
					required
					rows={2}
					placeholder="e.g. Rent near the office, not near the park"
				/>
			</Field>
			<Field label="Why?" errors={errors.reasoning}>
				<Textarea
					name="reasoning"
					bind:value={reasoning}
					required
					rows={3}
					placeholder="Your reasons. Future you will want to know."
				/>
			</Field>

			{#if chooseProject && projects.length}
				<Field label="Project" hint="optional">
					<NativeSelect.Root bind:value={picked} aria-label="Project">
						<NativeSelect.Option value="">No project</NativeSelect.Option>
						{#each projects as p (p.id)}
							<NativeSelect.Option value={p.id}>{p.title}</NativeSelect.Option>
						{/each}
					</NativeSelect.Root>
				</Field>
			{/if}

			{#if openItems.length}
				<fieldset class="grid gap-1.5">
					<legend class="mb-1 text-sm font-medium">This settles</legend>
					{#each openItems as item (item.id)}
						<label
							class="flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted"
						>
							<input
								type="checkbox"
								name="closes"
								value={item.id}
								bind:group={ticked}
								class="mt-0.5 size-4 accent-primary"
							/>
							{#if item.type === 'LOOP'}
								<CircleHelp class="mt-0.5 size-3.5 shrink-0 text-warning" />
							{:else}
								<Circle class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
							{/if}
							<span class="min-w-0">{item.body}</span>
						</label>
					{/each}
					<p class="text-xs text-muted-foreground">Ticked ones close and link to this decision.</p>
				</fieldset>
			{/if}

			<div>
				<button
					type="button"
					class="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
					aria-expanded={more}
					onclick={() => (more = !more)}
				>
					<ChevronRight class="size-4 transition {more ? 'rotate-90' : ''}" />
					More: title, rejected options, revisit date
				</button>
				<!-- hidden, not removed, so typed values survive collapsing -->
				<div class="mt-3 grid gap-3" hidden={!more}>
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
						<Input type="date" name="revisitAt" class="w-auto" />
					</Field>
				</div>
			</div>

			<Dialog.Footer>
				<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
				<Button type="submit" disabled={pending}>
					{#if pending}<LoaderCircle class="animate-spin" />{/if}
					Record decision
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
