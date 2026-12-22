<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Check from '@lucide/svelte/icons/check';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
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
	import Scale from '@lucide/svelte/icons/scale';
	import Circle from '@lucide/svelte/icons/circle';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import Linkify from './Linkify.svelte';
	import DecisionDialog from './DecisionDialog.svelte';
	import { postItem } from './post.js';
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
	let deciding = $state(false);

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

	async function finishWithNote(e: SubmitEvent) {
		e.preventDefault();
		if (await setStatus('DONE', outcome, 'Done')) noting = false;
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

	const convert = (type: 'TODO' | 'LOOP') =>
		run('convert', { id: item.id, type }, type === 'TODO' ? 'Now a to-do' : 'Now an open question');

	function remove() {
		if (confirm('Delete this for good?')) void run('delete', { id: item.id }, 'Deleted');
	}

	const doneWord = $derived(item.type === 'LOOP' ? 'Answered' : 'Done');
	const statusLabel = $derived(
		item.status === 'DONE' ? doneWord.toLowerCase() : item.status === 'DROPPED' ? 'dropped' : ''
	);
</script>

<li
	class={cn(
		'group/item rounded-xl border bg-card p-3 text-sm transition-opacity',
		!isNote && !open && 'opacity-70',
		busy && 'pointer-events-none opacity-60'
	)}
>
	<div class="flex items-start gap-3">
		<!-- the circle: click to finish (or reopen) -->
		{#if isNote}
			<span class="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden="true"
			></span>
		{:else if open}
			<button
				type="button"
				onclick={() => setStatus('DONE', '', doneWord)}
				class={cn(
					'group/check mt-0.5 grid size-4.5 shrink-0 place-items-center border border-input bg-background transition hover:border-success hover:bg-success/10',
					item.type === 'LOOP' ? 'rounded-md border-dashed' : 'rounded-full'
				)}
				title={item.type === 'LOOP' ? 'Mark as answered' : 'Mark as done'}
				aria-label={item.type === 'LOOP' ? 'Mark as answered' : 'Mark as done'}
			>
				<Check class="size-3 text-success opacity-0 group-hover/check:opacity-100" />
			</button>
		{:else}
			<button
				type="button"
				onclick={() => setStatus('OPEN', '', 'Reopened')}
				class="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-muted/70"
				title="Reopen"
				aria-label="Reopen"
			>
				{#if item.status === 'DONE'}<Check class="size-3" />{:else}<X class="size-3" />{/if}
			</button>
		{/if}

		<div class="min-w-0 flex-1">
			<p
				class={cn(
					'leading-relaxed whitespace-pre-wrap',
					item.status === 'DONE' && 'text-muted-foreground line-through',
					item.status === 'DROPPED' && 'text-muted-foreground'
				)}
			>
				<Linkify text={item.body} />
			</p>

			<div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
				{#if item.type === 'LOOP'}
					<KindBadge value="LOOP"><CircleHelp class="mr-1 size-3" /> question</KindBadge>
				{/if}
				{#if !isNote && !open && item.status}
					<KindBadge value={item.status}>{statusLabel}</KindBadge>
				{/if}
				{#if showProject && item.thread}
					<a
						href={resolve('/(app)/projects/[slug]', { slug: item.thread.slug })}
						class="font-medium hover:text-foreground hover:underline"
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
						<span>someday</span>
					{/if}
				{:else if item.closedAt}
					<span>{timeAgo(item.closedAt)}</span>
				{/if}
				{#if steps.length}
					<span class="tabular-nums">{stepsDone}/{steps.length} steps</span>
				{/if}
				{#if item.closedByDecision}
					<a
						href={resolve('/(app)/decisions/[id]', { id: item.closedByDecision.id })}
						class="inline-flex items-center gap-1 font-medium text-success hover:underline"
					>
						<Scale class="size-3" /> settled by: {item.closedByDecision.title}
					</a>
				{/if}
			</div>

			{#if item.resolution}
				<p class="mt-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
					Outcome: {item.resolution}
				</p>
			{/if}

			<!-- checklist steps -->
			{#if steps.length || addingStep}
				<ul class="mt-2 grid gap-1">
					{#each steps as s (s.id)}
						{@const done = s.status === 'DONE'}
						<li class="flex items-center gap-2">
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
							<span class={cn(done && 'text-muted-foreground line-through')}>{s.body}</span>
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

			<!-- replies: later thoughts on this line, kept with it -->
			{#if replies.length}
				<ul class="mt-2 grid gap-1.5 border-l-2 pl-3" aria-label="Replies">
					{#each replies as reply (reply.id)}
						<li>
							<p class="leading-relaxed whitespace-pre-wrap"><Linkify text={reply.body} /></p>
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
				<form class="mt-2 flex gap-1.5" onsubmit={submitReply}>
					<Input
						bind:value={replyText}
						placeholder="Add an update or a thought"
						aria-label="Reply"
						class="h-7 text-xs"
						onkeydown={(e: KeyboardEvent) => e.key === 'Escape' && (replying = false)}
						autofocus
					/>
					<Button type="submit" size="sm" variant="outline">Reply</Button>
					<Button size="sm" variant="ghost" onclick={() => (replying = false)}>Cancel</Button>
				</form>
			{/if}

			{#if noting}
				<form class="mt-2 flex gap-1.5" onsubmit={finishWithNote}>
					<Input
						bind:value={outcome}
						placeholder={item.type === 'LOOP' ? 'What is the answer?' : 'What was the outcome?'}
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
						class="-my-1 shrink-0 text-muted-foreground opacity-60 group-hover/item:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
						aria-label="More actions"
					>
						<Ellipsis />
					</Button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-56">
				<DropdownMenu.Item onSelect={() => (replying = true)}>
					<Reply /> Reply
				</DropdownMenu.Item>
				{#if isNote || open}
					<DropdownMenu.Item onSelect={() => (deciding = true)}>
						<Scale />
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
						{doneWord}, with a note
					</DropdownMenu.Item>
					{#if item.type === 'TODO'}
						<DropdownMenu.Item onSelect={() => (addingStep = true)}>
							<Plus /> Add a step
						</DropdownMenu.Item>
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
					<DropdownMenu.Item onSelect={() => setStatus('OPEN', '', 'Reopened')}>
						<Undo2 /> Reopen
					</DropdownMenu.Item>
				{/if}
				{#if projects.length}
					<DropdownMenu.Separator />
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
				{#if isNote || !open}
					<DropdownMenu.Separator />
					<DropdownMenu.Item variant="destructive" onSelect={remove}>
						<Trash2 /> Delete
					</DropdownMenu.Item>
				{/if}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</li>

{#if deciding}
	<DecisionDialog
		bind:open={deciding}
		threadId={item.thread?.id ?? null}
		decision={item.type === 'LOOP' ? '' : item.body}
		source={isNote ? null : { id: item.id, type: item.type, body: item.body }}
	/>
{/if}
