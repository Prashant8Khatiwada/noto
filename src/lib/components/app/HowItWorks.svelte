<script lang="ts">
	// The whole app in one table: what you write, what it becomes, where it waits.
	import Circle from '@lucide/svelte/icons/circle';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import FileText from '@lucide/svelte/icons/file-text';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import * as Dialog from '#lib/components/ui/dialog/index.js';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	// the mark is what makes the difference, so it stands out
	const lines = [
		{
			icon: FileText,
			tone: 'text-muted-foreground',
			mark: '',
			text: 'Landlord called back',
			is: 'A note',
			where: 'On the day, and on its project’s timeline'
		},
		{
			icon: Circle,
			tone: 'text-primary',
			mark: '[]',
			text: 'Email the landlord @fri',
			is: 'A to-do',
			where: 'On Today when due, in Open loops until done'
		},
		{
			icon: CircleHelp,
			tone: 'text-warning',
			mark: '?',
			text: 'Does the lease allow pets',
			is: 'A question',
			where: 'In Open loops until you answer it'
		},
		{
			icon: BookOpen,
			tone: 'text-violet-600 dark:text-violet-300',
			mark: '#',
			text: 'Rental sites +resources',
			is: 'Reference',
			where: 'In its project’s Reference, under the tag'
		}
	];
	const ways = [
		{ icon: PenLine, title: 'Write it', text: 'In the writing box: # Title +tag' },
		{ icon: Plus, title: 'Fill in the form', text: 'Add, next to Reference in a project' },
		{ icon: MessagesSquare, title: 'Paste an AI chat', text: 'Conversations makes many at once' }
	];
</script>

<Dialog.Root bind:open>
	<Dialog.Content size="lg" class="gap-7 sm:max-w-3xl">
		<Dialog.Header>
			<Dialog.Title class="text-xl tracking-tight">How Noto works</Dialog.Title>
			<Dialog.Description>
				Write one line at a time. How it starts decides what it becomes.
			</Dialog.Description>
		</Dialog.Header>

		<ul class="divide-y rounded-xl border">
			{#each lines as l (l.is)}
				<li class="grid items-center gap-x-6 gap-y-1.5 px-4 py-3 sm:grid-cols-[17rem_1fr]">
					<p class="truncate rounded-md bg-muted px-2.5 py-1.5 font-mono text-[13px]">
						{#if l.mark}<span class="mr-1 font-semibold text-primary">{l.mark}</span>{/if}{l.text}
					</p>
					<div class="flex items-start gap-2.5">
						<l.icon class="mt-0.5 size-4 shrink-0 {l.tone}" />
						<p>
							<span class="font-medium">{l.is}.</span>
							<span class="text-muted-foreground">{l.where}</span>
						</p>
					</div>
				</li>
			{/each}
		</ul>

		<section aria-labelledby="how-reference">
			<h3 id="how-reference" class="font-semibold">Three ways to add reference, one result</h3>
			<ul class="mt-3 grid gap-4 sm:grid-cols-3">
				{#each ways as w (w.title)}
					<li class="flex gap-2.5">
						<w.icon class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
						<p>
							<span class="block font-medium">{w.title}</span>
							<span class="text-muted-foreground">{w.text}</span>
						</p>
					</li>
				{/each}
			</ul>
		</section>

		<div class="grid gap-x-8 gap-y-4 border-t pt-5 sm:grid-cols-2">
			<p class="text-muted-foreground">
				<span class="font-medium text-foreground">Anywhere in a line:</span>
				<span class="font-mono text-foreground">#project</span> files it,
				<span class="font-mono text-foreground">@fri</span> dates it,
				<span class="font-mono text-foreground">+tag</span> groups it.
			</p>
			<p class="flex gap-2.5 text-muted-foreground">
				<Scale class="mt-0.5 size-4 shrink-0 text-success" />
				<span>
					<span class="font-medium text-foreground">Decisions</span> have their own button. Say what you
					chose and why; it can settle open questions.
				</span>
			</p>
		</div>
	</Dialog.Content>
</Dialog.Root>
