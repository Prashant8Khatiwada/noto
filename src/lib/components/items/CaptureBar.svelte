<script lang="ts">
	import { tick } from 'svelte';
	import { applyAction, enhance } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { askAi } from '#lib/components/ai/ask.js';
	import { toast } from 'svelte-sonner';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Circle from '@lucide/svelte/icons/circle';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import { dateOptions } from '#lib/capture/editor.js';
	import RichText from '#lib/components/editor/RichText.svelte';
	import type { RichTextApi, Suggest } from '#lib/editor/types.js';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import X from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { isLong, isOnlyCode } from '#lib/markdown.js';
	import DocCard from './DocCard.svelte';
	import { looksLikeConversation } from '#lib/conversations.js';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import { parseCapture, type ItemKind } from '#lib/capture/parse.js';
	import { isReference } from '#lib/reference.js';
	import { itemNames } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { dayLabel, type Day } from '#lib/utils/day.js';

	type Project = { id: string; title: string; slug: string };
	type Props = {
		projects: Project[];
		today: Day;
		/** lines without a #tag go here (the project page you're on) */
		defaultProject?: Project | null;
		/** lines without an @date go here (the day page you're on), instead of today */
		defaultDay?: Day | null;
		placeholder?: string;
		/** focus the box when it appears */
		autofocus?: boolean;
		class?: string;
	};
	let {
		projects,
		today,
		defaultProject = null,
		defaultDay = null,
		placeholder,
		autofocus = false,
		class: className
	}: Props = $props();
	// unique per bar, so two on one page don't clash
	const helpId = $props.id();
	const baseDay = $derived(defaultDay ?? today);

	let text = $state('');
	let pending = $state(false);
	let error = $state('');
	let box = $state<RichTextApi>();
	let form = $state<HTMLFormElement>();
	// the user can take the default project off for this capture
	let dismissedDefault = $state<string | null>(null);
	const target = $derived(
		defaultProject && dismissedDefault !== defaultProject.id ? defaultProject : null
	);

	// long texts pasted here: each a card under the box, saved as one note
	let docs = $state<string[]>([]);
	function takePaste(t: string) {
		if (isOnlyCode(t)) return false;
		// a long list of to-dos or lines is still many items, so it goes in the box
		const whole = looksLikeConversation(t) || (isLong(t) && parseCapture(t, today).length === 1);
		if (whole) docs.push(t.trim());
		return whole;
	}
	function removeDoc(i: number) {
		docs.splice(i, 1);
		error = '';
	}
	function sortIt(i: number) {
		ui.conversation = docs[i];
		const into = target ? `?project=${target.id}` : '';
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved here
		void goto(`${resolve('/(app)/import')}${into}`);
	}
	async function toBox(i: number) {
		text = text.trim() ? `${text}\n${docs[i]}` : docs[i];
		removeDoc(i);
		await tick();
		box?.focus();
	}

	const parsed = $derived(parseCapture(text, today));
	// the marks under the box: click to put one in, hover to see how to use it
	const marks = [
		{
			mark: '[]',
			name: 'to-do',
			help: 'Something to do. Start the line with [] and it gets a box to tick.',
			example: '[] Renew passport @fri'
		},
		{
			mark: '?',
			name: 'question',
			help: 'Something to find out. Start the line with ? and it stays in Open loops until you answer it.',
			example: '? Is parking included'
		},
		{
			mark: '#',
			name: 'project',
			help: 'Files the line in a project. Type # and pick one from the list.',
			example: 'Called the landlord #flat-hunt'
		},
		{
			mark: '@',
			name: 'date',
			help: 'Puts the line on a day: @today, @fri, @tomorrow. @someday keeps it off your days.',
			example: '[] Pay rent @tomorrow'
		},
		{
			mark: '+',
			name: 'tag',
			help: 'Groups lines, so you can find them in Knowledge. In a project, a tagged note is also kept under Reference. So is a note that starts with a title: # and a space.',
			example: 'Useful course on agents +resources'
		},
		{
			mark: '/',
			name: 'format',
			help: 'Headings, lists, quotes and code. Type / on an empty line and pick one.',
			example: '/heading'
		}
	];

	// optional AI: rewrites the text in capture syntax; the user checks it, then saves
	const aiEnabled = $derived(page.data.aiEnabled === true);
	let tidying = $state(false);
	async function tidy() {
		tidying = true;
		const res = await askAi<{ text: string }>(resolve('/(app)/ai/capture'), {
			text,
			...(defaultDay && { day: defaultDay })
		});
		tidying = false;
		if (!res) return;
		if (!res.text.trim()) {
			toast.info('Nothing to tidy up there.');
			return;
		}
		text = res.text;
		await tick();
		box?.focus();
		toast.success('Tidied up. Check it, then press Enter to save.');
	}
	const bySlug = $derived(new Map(projects.map((p) => [p.slug, p])));

	const typeIcon: Record<ItemKind, typeof Circle> = {
		NOTE: StickyNote,
		TODO: Circle,
		LOOP: CircleHelp
	};

	// ---- #project and @date suggestions at the caret ("/" commands are the editor's own)
	const suggest: Suggest = (t) => {
		const q = t.query;
		if (t.kind === 'project')
			return projects
				.filter((p) => p.slug.includes(q) || p.title.toLowerCase().includes(q))
				.slice(0, 6)
				.map((p) => ({ key: p.id, label: p.title, hint: p.slug, insert: `${p.slug} |` }));
		return dateOptions(baseDay, q).map((o) => ({
			key: o.word,
			label: o.label,
			hint: o.hint,
			insert: `${o.word} |`
		}));
	};

	// ---- files: paste, drop or the paperclip; each becomes an image or a link in the text
	let uploading = $state(0);
	let fileInput = $state<HTMLInputElement>();

	function save() {
		if (!uploading && (parsed.length || docs.length)) form?.requestSubmit();
	}

	function summary(count: number, names: string[]) {
		const what = count === 1 ? 'Saved' : `Saved ${count} items`;
		return names.length ? `${what} to ${names.join(', ')}` : what;
	}
</script>

<form
	bind:this={form}
	method="POST"
	action="{resolve('/(app)/items')}?/capture"
	class={cn(
		// focus only changes colour (border + a soft ring drawn as a shadow), never size
		'@container rounded-2xl border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10',
		error && 'border-destructive/50',
		className
	)}
	use:enhance={() => {
		pending = true;
		error = '';
		// The action lives on /items, so don't let enhance apply its result as a page:
		// that would navigate there. Just refresh the current page's data.
		return async ({ result }) => {
			pending = false;
			if (result.type === 'success') {
				const d = result.data as { captured: number; projects: string[] };
				text = '';
				docs = [];
				toast.success(summary(d.captured, d.projects));
				await invalidateAll();
				box?.focus();
			} else if (result.type === 'failure') {
				const msg = result.data?.captureError;
				error = typeof msg === 'string' ? msg : 'Could not save that';
			} else if (result.type === 'redirect') {
				await applyAction(result); // logged out: go to /login
			} else {
				toast.error('Something went wrong. Please try again.');
			}
		};
	}}
>
	<input type="hidden" name="threadId" value={target?.id ?? ''} />
	<input type="hidden" name="day" value={defaultDay ?? ''} />
	<div class="relative">
		<RichText
			bind:value={text}
			bind:uploading
			bind:api={box}
			name="text"
			label="Capture a note, to-do or question"
			describedby={helpId}
			{autofocus}
			{suggest}
			onpastetext={takePaste}
			placeholder={placeholder ??
				(target
					? 'Write something…'
					: defaultDay
						? `Add to ${dayLabel(defaultDay, today)}…`
						: 'Write a line, or paste Markdown or a whole AI chat…')}
			class="max-h-[420px] min-h-24 overflow-y-auto pt-5 pr-6 pb-3 pl-13 text-base leading-7"
			onsubmit={save}
			oninput={() => (error = '')}
			oncancel={() => (document.activeElement as HTMLElement | null)?.blur()}
		/>
		<PenLine
			class="pointer-events-none absolute top-6.5 left-5.5 size-4 text-muted-foreground"
			aria-hidden="true"
		/>
	</div>

	{#if docs.length}
		<ul class="grid gap-2 px-4 pb-4" aria-label="Pasted texts">
			{#each docs as doc, i (i)}
				<li class="flex flex-wrap items-center gap-2">
					<input type="hidden" name="doc" value={doc} />
					<DocCard text={doc} onremove={() => removeDoc(i)}>
						{#snippet actions()}
							<Button variant="outline" onclick={() => toBox(i)}>Edit in the box</Button>
						{/snippet}
					</DocCard>
					{#if looksLikeConversation(doc)}
						<Button
							variant="ghost"
							size="sm"
							class="text-primary"
							title="A road with stops, open questions and notes"
							onclick={() => sortIt(i)}
						>
							<MessagesSquare /> Make a plan of it
						</Button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}

	<!-- where it goes and, while writing, what will be saved -->
	<div
		id={helpId}
		class="flex h-10 items-center gap-4 overflow-hidden px-5.5 pb-3 text-[13px] whitespace-nowrap text-muted-foreground"
	>
		{#if defaultDay}
			<span class="rounded-full bg-muted px-3 py-1 font-medium text-foreground">
				on {dayLabel(defaultDay, today)}
			</span>
		{/if}
		{#if target}
			<span
				class="inline-flex items-center gap-1 rounded-full bg-primary/10 py-1 pr-1.5 pl-3 font-medium text-primary"
			>
				in {target.title}
				<button
					type="button"
					class="rounded-full p-0.5 hover:bg-primary/15"
					aria-label="Don't add to this project"
					title="Don't add to this project"
					onclick={() => (dismissedDefault = target.id)}
				>
					<X class="size-3" />
				</button>
			</span>
		{/if}

		{#if error}
			<span class="font-medium text-destructive" role="alert">{error}</span>
		{:else if parsed.length === 0}
			<span class="text-muted-foreground/80 @max-lg:hidden">↵ save · ⇧↵ new line</span>
		{:else}
			{#each parsed.slice(0, 4) as p, i (i)}
				{@const Icon = typeIcon[p.type]}
				{@const proj = p.project ? bySlug.get(p.project) : target}
				<span class="inline-flex min-w-0 shrink-0 items-center gap-1.5">
					<Icon class="size-3.5 shrink-0" />
					<span class="font-medium text-foreground">{itemNames[p.type]}</span>
					{#if p.project && !proj}
						<span class="text-destructive">#{p.project}: no such project</span>
					{:else if proj && proj !== target}
						<span>· {proj.title}</span>
					{/if}
					{#if p.type !== 'NOTE'}
						<span>· {p.day === null ? 'someday' : dayLabel(p.day ?? baseDay, today)}</span>
					{:else if (p.day ?? baseDay) !== today}
						<span>· {dayLabel(p.day ?? baseDay, today)}</span>
					{/if}
					{#if p.type === 'NOTE' && proj && isReference(p.body)}
						<span class="font-medium text-primary">· also in Reference</span>
					{/if}
					{#if p.steps.length}<span>· {p.steps.length} steps</span>{/if}
				</span>
			{/each}
			{#if parsed.length > 4}<span>and {parsed.length - 4} more</span>{/if}
		{/if}
	</div>

	<div class="flex items-center gap-3 border-t border-border/60 py-3 pr-4 pl-3.5">
		<div
			class="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1"
			role="group"
			aria-label="Marks"
		>
			{#each marks as m (m.mark)}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<button
								{...props}
								type="button"
								class="flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
								onmousedown={(e) => e.preventDefault()}
								onclick={() => box?.mark(m.mark)}
							>
								<span class="font-mono text-foreground/80">{m.mark}</span>
								<span class="@max-xl:sr-only">{m.name}</span>
							</button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6} class="block max-w-72 px-4 py-3">
						<p class="text-[13px] leading-5">{m.help}</p>
						<p class="mt-2 font-mono text-xs opacity-75">{m.example}</p>
					</Tooltip.Content>
				</Tooltip.Root>
			{/each}
		</div>
		<div class="ml-auto flex shrink-0 items-center gap-2">
			<input
				bind:this={fileInput}
				type="file"
				multiple
				hidden
				accept="image/png,image/jpeg,image/gif,image/webp,application/pdf,text/plain"
				onchange={(e) => {
					void box?.insertFiles([...(e.currentTarget.files ?? [])]);
					e.currentTarget.value = '';
				}}
			/>
			<Button
				type="button"
				size="icon-sm"
				variant="ghost"
				class="text-muted-foreground"
				disabled={uploading > 0}
				aria-label="Attach a file or image"
				title="Attach a file or image (or paste / drop it)"
				onclick={() => fileInput?.click()}
			>
				{#if uploading}<LoaderCircle class="animate-spin" />{:else}<Paperclip />{/if}
			</Button>
			{#if aiEnabled && text.trim()}
				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					class="text-primary"
					disabled={tidying || pending}
					aria-label="Tidy up with AI"
					title="Tidy up with AI: you check it before saving"
					onclick={tidy}
				>
					{#if tidying}<LoaderCircle class="animate-spin" />{:else}<Sparkles />{/if}
				</Button>
			{/if}
			<Button
				type="submit"
				size="sm"
				disabled={pending || uploading > 0 || !(parsed.length || docs.length)}
				aria-label="Save"
				title="Save (Enter)"
			>
				{#if pending}<LoaderCircle class="animate-spin" />{:else}<CornerDownLeft />{/if}
				Save
			</Button>
		</div>
	</div>
</form>
