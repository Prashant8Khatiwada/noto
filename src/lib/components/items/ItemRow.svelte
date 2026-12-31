<script lang="ts">
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Check from '@lucide/svelte/icons/check';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import CalendarArrowUp from '@lucide/svelte/icons/calendar-arrow-up';
	import CalendarClock from '@lucide/svelte/icons/calendar-clock';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import MessageSquareText from '@lucide/svelte/icons/message-square-text';
	import Reply from '@lucide/svelte/icons/reply';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import Circle from '@lucide/svelte/icons/circle';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { toast } from 'svelte-sonner';
	import { askAi } from '#lib/components/ai/ask.js';
	import { deleteWithUndo, isHidden } from './undo.svelte.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import CopySub from '#lib/components/app/CopySub.svelte';
	import { oneItemMarkdown, plainItem, written, type CopyAs } from '#lib/copy.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import Markdown from './Markdown.svelte';
	import LongText from '#lib/components/reader/LongText.svelte';
	import NoteDialog from './NoteDialog.svelte';
	import TextEditor from './TextEditor.svelte';
	import DecisionDialog from './DecisionDialog.svelte';
	import { stepForNote } from '#lib/components/reading/reading.svelte.js';
	import { noteLabel } from '#lib/reference.js';
	import { postItem, sendItem } from './post.js';
	import { cn } from '#lib/utils.js';
	import { addDays, dateToDay, dayLabel, type Day } from '#lib/utils/day.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { ItemRowData } from '#lib/server/repositories/items.js';

	type Props = {
		item: ItemRowData;
		today: Day;
		/** hide the project link when the list is already inside that project */
		showProject?: boolean;
	};
	let { item, today, showProject = true }: Props = $props();

	const isNote = $derived(item.type === 'NOTE');
	const isQuestion = $derived(item.type === 'LOOP');
	const open = $derived(item.status === 'OPEN');
	const day = $derived(item.day ? dateToDay(item.day) : null);
	const carried = $derived(open && day !== null && day < today);
	const steps = $derived(item.children.filter((c) => c.type === 'TODO'));
	const replies = $derived(item.children.filter((c) => c.type === 'NOTE'));
	const stepsDone = $derived(steps.filter((s) => s.status === 'DONE').length);

	let busy = $state(false);
	let noting = $state(false);
	let addingStep = $state(false);
	let outcome = $state('');
	let stepText = $state('');
	let replying = $state(false);
	let replyText = $state('');
	let replyForm = $state<HTMLFormElement>();
	let deciding = $state(false);
	let editing = $state(false);

	async function run(...args: Parameters<typeof postItem>) {
		busy = true;
		const ok = await postItem(...args);
		busy = false;
		return ok;
	}

	const setStatus = (status: 'OPEN' | 'DONE' | 'DROPPED', resolution = '', msg?: string) =>
		run('status', { id: item.id, status, resolution }, msg);
	const moveTo = (d: string, msg: string) => run('move', { id: item.id, day: d }, msg);
	const fileInto = (threadId: string, msg: string) => run('file', { id: item.id, threadId }, msg);
	// every page under (app) has the project list from the layout
	const projects = $derived(
		(page.data.projects ?? []) as { id: string; title: string; slug: string }[]
	);

	async function finishWithNote(e: Event) {
		e.preventDefault();
		if (isQuestion && !outcome.trim()) return;
		if (await setStatus('DONE', outcome, doneWord)) noting = false;
	}

	// a question isn't ticked off like a to-do: the box opens a place for its answer
	const finish = () => (isQuestion ? (noting = true) : setStatus('DONE', '', doneWord));
	async function reopen() {
		const before = item.resolution ?? '';
		if (!(await setStatus('OPEN', '', 'Reopened'))) return;
		outcome = before; // the old answer is there to change
		if (isQuestion && before) noting = true;
	}

	async function submitStep(e: SubmitEvent) {
		e.preventDefault();
		if (!stepText.trim()) return;
		if (await run('addStep', { parentId: item.id, body: stepText })) stepText = '';
	}

	async function submitReply(e: SubmitEvent) {
		e.preventDefault();
		if (!replyText.trim()) return;
		if (await run('reply', { parentId: item.id, body: replyText }, 'Reply added')) {
			replyText = '';
			replying = false;
		}
	}

	// optional AI: suggested checklist steps, added only once the user picks them
	const aiEnabled = $derived(page.data.aiEnabled === true);
	let suggesting = $state(false);
	let suggested = $state<string[] | null>(null);
	let picked = $state<string[]>([]);
	async function suggestSteps() {
		suggesting = true;
		const res = await askAi<{ steps: string[] }>(resolve('/(app)/ai/steps'), { id: item.id });
		suggesting = false;
		if (!res) return;
		if (!res.steps.length) {
			toast.info('No more steps to suggest.');
			return;
		}
		suggested = res.steps;
		picked = [...res.steps];
	}
	async function addPicked() {
		const list = picked;
		busy = true;
		for (const body of list) {
			await postItem('addStep', { parentId: item.id, body });
		}
		busy = false;
		toast.success(`Added ${list.length} step${list.length === 1 ? '' : 's'}`);
		suggested = null;
	}

	const convert = (type: 'TODO' | 'LOOP') =>
		run('convert', { id: item.id, type }, type === 'TODO' ? 'Now a to-do' : 'Now an open question');

	// the text and its steps, changed right here (a note has its own form)
	let draft = $state('');
	let draftSteps = $state<{ id: string; body: string; was: string }[]>([]);
	const canSave = $derived(!!draft.trim() && draftSteps.every((s) => s.body.trim()));
	function edit() {
		draft = item.body;
		draftSteps = steps.map((s) => ({ id: s.id, body: s.body, was: s.body }));
		editing = true;
	}
	async function saveEdit(e?: SubmitEvent) {
		e?.preventDefault();
		if (!canSave || busy) return;
		busy = true;
		const gone = steps.filter((s) => !draftSteps.some((d) => d.id === s.id));
		const changes = [
			...(draft.trim() === item.body ? [] : [{ id: item.id, body: draft }]),
			...draftSteps.filter((d) => d.body.trim() !== d.was)
		];
		let ok = true;
		for (const c of changes) ok &&= !!(await sendItem('edit', { id: c.id, body: c.body }));
		for (const s of gone) ok &&= !!(await sendItem('delete', { id: s.id }));
		await invalidateAll();
		busy = false;
		if (!ok) return;
		editing = false;
		if (changes.length || gone.length) toast.success('Saved');
	}

	async function remove() {
		if (item.nodeId) {
			const yes = await confirm({
				title: 'Delete it from the roadmap too?',
				description:
					'It’s a line on the roadmap. Its steps and what’s on its page there go with it.',
				confirmLabel: 'Delete',
				destructive: true
			});
			if (!yes) return;
		}
		deleteWithUndo(
			item.id,
			{ NOTE: 'Note', TODO: 'To-do', LOOP: 'Question' }[item.type] + ' deleted'
		);
	}

	const doneWord = $derived(item.type === 'LOOP' ? 'Answered' : 'Done');
	const statusLabel = $derived(
		item.status === 'DONE'
			? isQuestion && !item.resolution && !item.closedByDecision
				? 'Closed without an answer'
				: doneWord
			: item.status === 'DROPPED'
				? 'Dropped'
				: ''
	);
</script>

{#if !isHidden(item.id)}
	<li
		class={cn(
			'group/item px-4 py-3 text-sm transition-[opacity,background-color] hover:bg-muted/30',
			busy && 'pointer-events-none opacity-60'
		)}
	>
		<div class="flex items-start gap-3">
			<!-- the circle: click to finish (or reopen) -->
			{#if isNote}
				<span class="grid h-6 w-4.5 shrink-0 place-items-center" aria-hidden="true">
					<span class="size-1.5 rounded-full bg-muted-foreground/50"></span>
				</span>
			{:else if open}
				<button
					type="button"
					onclick={finish}
					class={cn(
						'group/check mt-[3px] grid size-4.5 shrink-0 place-items-center border-[1.5px] bg-background transition hover:border-success hover:bg-success/10',
						item.type === 'LOOP'
							? 'rounded-md border-dashed border-warning/70'
							: 'rounded-full border-muted-foreground/40'
					)}
					title={isQuestion ? 'Answer' : 'Mark as done'}
					aria-label={isQuestion ? 'Answer this question' : 'Mark as done'}
				>
					<Check class="size-3 text-success opacity-0 group-hover/check:opacity-100" />
				</button>
			{:else}
				<button
					type="button"
					onclick={reopen}
					class={cn(
						'mt-[3px] grid size-4.5 shrink-0 place-items-center rounded-full transition hover:opacity-80',
						item.status === 'DONE' ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'
					)}
					title="Reopen"
					aria-label="Reopen"
				>
					{#if item.status === 'DONE'}<Check class="size-3" />{:else}<X class="size-3" />{/if}
				</button>
			{/if}

			{#if editing && !isNote}
				<form class="grid min-w-0 flex-1 gap-3 pb-1" aria-label="Edit" onsubmit={saveEdit}>
					<TextEditor
						bind:value={draft}
						label="Text"
						autofocus
						onsubmit={() => void saveEdit()}
						oncancel={() => (editing = false)}
					/>
					{#if draftSteps.length}
						<ul class="grid gap-1.5" aria-label="Steps">
							{#each draftSteps as s, i (s.id)}
								<li class="flex items-start gap-1.5">
									<Textarea
										bind:value={s.body}
										rows={1}
										maxlength={2000}
										aria-label="Step {i + 1}"
										class="min-h-8 py-1.5"
										onkeydown={(e: KeyboardEvent) => {
											if (e.key === 'Escape') editing = false;
											if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
											e.preventDefault();
											void saveEdit();
										}}
									/>
									<Button
										variant="ghost"
										size="icon-sm"
										class="text-muted-foreground"
										aria-label="Remove step {i + 1}"
										title="Remove"
										onclick={() => (draftSteps = draftSteps.filter((d) => d.id !== s.id))}
									>
										<X />
									</Button>
								</li>
							{/each}
						</ul>
					{/if}
					<div class="flex gap-1.5">
						<Button type="submit" size="sm" disabled={!canSave}>Save</Button>
						<Button size="sm" variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
					</div>
				</form>
			{/if}
			<div class={cn('min-w-0 flex-1', editing && !isNote && 'hidden')} data-reading>
				<LongText
					text={item.body}
					doc="note:{item.id}"
					class={cn(
						'text-[15px] leading-6',
						item.status === 'DONE' &&
							'text-muted-foreground line-through decoration-muted-foreground/50',
						item.status === 'DROPPED' && 'text-muted-foreground'
					)}
				/>

				<!-- one line of meta: facts separated by · -->
				<div
					class="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground [&>*+*]:before:mr-1.5 [&>*+*]:before:content-['·']"
				>
					{#if item.type === 'LOOP' && open}
						<span class="font-medium text-warning">Question</span>
					{/if}
					{#if !isNote && !open}
						<span class={cn(item.status === 'DONE' && 'font-medium text-success')}>
							{statusLabel}{#if item.closedAt}&nbsp;{timeAgo(item.closedAt)}{/if}
						</span>
					{/if}
					{#if showProject && item.thread}
						<a
							href={resolve('/(app)/projects/[slug]', { slug: item.thread.slug })}
							class="hover:text-foreground hover:underline"
						>
							{item.thread.title}
						</a>
					{/if}
					{#if isNote}
						<time datetime={item.createdAt.toISOString()} title={item.createdAt.toLocaleString()}>
							{timeAgo(item.createdAt)}
						</time>
					{:else if open}
						{#if carried && day}
							<span class="font-medium text-warning" title="Not done on the day it was for">
								from {dayLabel(day, today)}
							</span>
						{:else if day && day !== today}
							<span>{dayLabel(day, today)}</span>
						{:else if !day}
							<span>Someday</span>
						{/if}
					{/if}
					{#if steps.length}
						<span class="tabular-nums">{stepsDone}/{steps.length} steps</span>
					{/if}
					{#if item.closedByDecision}
						<a
							href={resolve('/(app)/decisions/[id]', { id: item.closedByDecision.id })}
							class="inline-flex items-center gap-1 text-success hover:underline"
						>
							<DecisionIcon class="size-3" /> settled by: {item.closedByDecision.title}
						</a>
					{/if}
				</div>

				{#if item.resolution}
					<p class="mt-1 text-sm whitespace-pre-line text-muted-foreground">
						<span class="font-medium text-foreground/80">{isQuestion ? 'Answer' : 'Outcome'}:</span>
						{item.resolution}
					</p>
				{/if}

				<!-- checklist steps -->
				{#if steps.length || addingStep}
					<ul class="mt-2 grid gap-1">
						{#each steps as s (s.id)}
							{@const done = s.status === 'DONE'}
							<li class="flex min-w-0 items-center gap-2">
								<button
									type="button"
									onclick={() =>
										run('status', { id: s.id, status: done ? 'OPEN' : 'DONE', resolution: '' })}
									class={cn(
										'grid size-4 shrink-0 place-items-center rounded border transition',
										done
											? 'border-success bg-success text-white'
											: 'border-input bg-background hover:border-success'
									)}
									aria-label={done ? `Untick ${s.body}` : `Tick ${s.body}`}
								>
									{#if done}<Check class="size-3" />{/if}
								</button>
								<Markdown
									text={s.body}
									class={cn('min-w-0 wrap-anywhere', done && 'text-muted-foreground line-through')}
								/>
							</li>
						{/each}
					</ul>
				{/if}
				{#if addingStep}
					<form class="mt-2 flex gap-1.5" onsubmit={submitStep}>
						<Input
							bind:value={stepText}
							placeholder="Add a step, e.g. passport photo"
							aria-label="New step"
							class="h-7 text-xs"
							onkeydown={(e: KeyboardEvent) => e.key === 'Escape' && (addingStep = false)}
							autofocus
						/>
						<Button type="submit" size="sm" variant="outline">Add</Button>
						<Button size="sm" variant="ghost" onclick={() => (addingStep = false)}>Close</Button>
					</form>
				{/if}

				{#if suggesting}
					<p class="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
						<LoaderCircle class="size-4 animate-spin" /> Thinking of steps…
					</p>
				{:else if suggested}
					<div class="mt-2 rounded-lg border border-primary/25 bg-primary/5 p-3">
						<p class="mb-2 flex items-center gap-1.5 text-xs font-medium text-primary">
							<Sparkles class="size-3.5" /> Suggested steps: untick any you don't want
						</p>
						<ul class="grid gap-1">
							{#each suggested as step (step)}
								<li>
									<label class="flex cursor-pointer items-center gap-2">
										<Checkbox
											bind:checked={
												() => picked.includes(step),
												(on) => (picked = on ? [...picked, step] : picked.filter((x) => x !== step))
											}
										/>
										{step}
									</label>
								</li>
							{/each}
						</ul>
						<div class="mt-3 flex gap-2">
							<Button size="sm" disabled={!picked.length} onclick={addPicked}>
								Add {picked.length} step{picked.length === 1 ? '' : 's'}
							</Button>
							<Button size="sm" variant="ghost" onclick={() => (suggested = null)}>Dismiss</Button>
						</div>
					</div>
				{/if}

				<!-- replies: later thoughts on this line, kept with it -->
				{#if replies.length}
					<ul class="mt-2 grid gap-2 border-l-2 pl-3" aria-label="Replies">
						{#each replies as reply (reply.id)}
							<li>
								<LongText text={reply.body} doc="note:{reply.id}" class="leading-6" />
								<time
									class="text-xs text-muted-foreground"
									datetime={reply.createdAt.toISOString()}
									title={reply.createdAt.toLocaleString()}
								>
									{timeAgo(reply.createdAt)}
								</time>
							</li>
						{/each}
					</ul>
				{/if}
				{#if replying}
					<form class="mt-3 -mr-10 grid gap-2.5 pb-1" onsubmit={submitReply} bind:this={replyForm}>
						<TextEditor
							bind:value={replyText}
							label="Reply"
							placeholder="Add an update or a thought. / for formatting"
							autofocus
							onsubmit={() => replyForm?.requestSubmit()}
							oncancel={() => (replying = false)}
						/>
						<div class="flex gap-1.5">
							<Button type="submit" size="sm" variant="outline">Reply</Button>
							<Button size="sm" variant="ghost" onclick={() => (replying = false)}>Cancel</Button>
						</div>
					</form>
				{/if}

				{#if noting && isQuestion}
					<form class="mt-3 -mr-10 grid gap-2.5 pb-1" onsubmit={finishWithNote}>
						<Textarea
							bind:value={outcome}
							rows={2}
							maxlength={2000}
							placeholder="What is the answer?"
							aria-label="Answer"
							onkeydown={(e: KeyboardEvent) => {
								if (e.key === 'Escape') noting = false;
								if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void finishWithNote(e);
							}}
							autofocus
						/>
						<div class="flex gap-1.5">
							<Button type="submit" size="sm" disabled={!outcome.trim()}>Save answer</Button>
							<Button size="sm" variant="ghost" onclick={() => (noting = false)}>Cancel</Button>
						</div>
						<!-- the two other ways to close a question, quieter than answering it -->
						<p class="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
							{#each [{ label: 'Make it a decision', run: () => (deciding = true) }, { label: 'No longer needed', run: () => setStatus('DROPPED', '', 'Dropped') }] as other (other.label)}
								<button
									type="button"
									onclick={other.run}
									class="rounded-sm underline decoration-dotted underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
								>
									{other.label}
								</button>
							{/each}
						</p>
					</form>
				{:else if noting}
					<form class="mt-3 -mr-10 flex gap-1.5 pb-1" onsubmit={finishWithNote}>
						<Input
							bind:value={outcome}
							placeholder="What was the outcome?"
							aria-label="Outcome"
							class="h-7 text-xs"
							autofocus
						/>
						<Button type="submit" size="sm" variant="outline">{doneWord}</Button>
						<Button size="sm" variant="ghost" onclick={() => (noting = false)}>Cancel</Button>
					</form>
				{/if}
			</div>

			<!-- everything else lives in the menu -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant="ghost"
							size="icon-sm"
							class="-my-0.5 shrink-0 text-muted-foreground"
							aria-label="More actions"
						>
							<Ellipsis />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-56">
					<DropdownMenu.Item onSelect={() => (isNote ? (editing = true) : edit())}>
						<Pencil /> Edit
					</DropdownMenu.Item>
					<DropdownMenu.Item onSelect={() => (replying = true)}>
						<Reply /> Reply
					</DropdownMenu.Item>
					{#if isNote}
						<DropdownMenu.Item onSelect={() => stepForNote(item.id, noteLabel(item.body))}>
							<Paperclip /> Attach to a step…
						</DropdownMenu.Item>
					{/if}
					{#if isNote || open}
						<DropdownMenu.Item onSelect={() => (deciding = true)}>
							<DecisionIcon />
							{item.type === 'LOOP' ? 'Answer with a decision' : 'Promote to decision'}
						</DropdownMenu.Item>
					{/if}
					{#if isNote}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => convert('TODO')}>
							<Circle /> Turn into a to-do
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => convert('LOOP')}>
							<CircleHelp /> Turn into an open question
						</DropdownMenu.Item>
					{/if}
					{#if !isNote && open}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => (noting = true)}>
							<MessageSquareText />
							{isQuestion ? 'Answer' : 'Done, with a note'}
						</DropdownMenu.Item>
						{#if item.type === 'TODO'}
							<DropdownMenu.Item onSelect={() => (addingStep = true)}>
								<Plus /> Add a step
							</DropdownMenu.Item>
							{#if item.thread}
								<DropdownMenu.Item
									onSelect={() =>
										run(
											'road',
											{ id: item.id, on: item.nodeId === null ? '1' : '0' },
											item.nodeId === null ? 'On the roadmap' : 'Off the roadmap'
										)}
								>
									<RoadmapIcon />
									{item.nodeId === null ? 'Put on the roadmap' : 'Take off the roadmap'}
								</DropdownMenu.Item>
							{/if}
							{#if aiEnabled}
								<DropdownMenu.Item onSelect={suggestSteps}>
									<Sparkles /> Suggest steps
								</DropdownMenu.Item>
							{/if}
						{/if}
						<DropdownMenu.Separator />
						{#if day !== today}
							<DropdownMenu.Item onSelect={() => moveTo(today, 'Moved to today')}>
								<CalendarArrowUp /> Today
							</DropdownMenu.Item>
						{/if}
						<DropdownMenu.Item onSelect={() => moveTo(addDays(today, 1), 'Moved to tomorrow')}>
							<CalendarClock /> Tomorrow
						</DropdownMenu.Item>
						<DropdownMenu.Item onSelect={() => moveTo(addDays(today, 7), 'Moved to next week')}>
							<CalendarDays /> Next week
						</DropdownMenu.Item>
						{#if day !== null}
							<DropdownMenu.Item onSelect={() => moveTo('', 'Moved to someday')}>
								<CalendarOff /> Someday
							</DropdownMenu.Item>
						{/if}
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => setStatus('DROPPED', '', 'Dropped')}>
							<X /> Drop: no longer needed
						</DropdownMenu.Item>
					{:else if !isNote}
						<DropdownMenu.Item onSelect={reopen}>
							<Undo2 /> Reopen
						</DropdownMenu.Item>
					{/if}
					<DropdownMenu.Separator />
					<CopySub
						get={(as: CopyAs) => written(as, plainItem(item, page.url.origin), oneItemMarkdown)}
					/>
					{#if projects.length}
						<DropdownMenu.Sub>
							<DropdownMenu.SubTrigger>
								<FolderInput />
								{item.thread ? 'Move to project' : 'Add to project'}
							</DropdownMenu.SubTrigger>
							<DropdownMenu.SubContent class="max-h-72 w-56 overflow-y-auto">
								{#each projects as p (p.id)}
									<DropdownMenu.Item
										disabled={item.thread?.id === p.id}
										onSelect={() => fileInto(p.id, `Moved to ${p.title}`)}
									>
										<span class="truncate">{p.title}</span>
									</DropdownMenu.Item>
								{/each}
								{#if item.thread}
									<DropdownMenu.Separator />
									<DropdownMenu.Item onSelect={() => fileInto('', 'Taken out of the project')}>
										No project
									</DropdownMenu.Item>
								{/if}
							</DropdownMenu.SubContent>
						</DropdownMenu.Sub>
					{/if}
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive" onSelect={remove}>
						<Trash2 /> Delete{item.nodeId ? '…' : ''}
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		</div>
	</li>
{/if}

{#if editing && isNote}
	<NoteDialog bind:open={editing} note={item} edit />
{/if}

{#if deciding}
	<DecisionDialog
		bind:open={deciding}
		threadId={item.thread?.id ?? null}
		decision={isQuestion ? outcome : item.body}
		source={isNote ? null : { id: item.id, type: item.type, body: item.body }}
	/>
{/if}
