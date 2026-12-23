<script lang="ts">
	import { tick } from 'svelte';
	import { applyAction, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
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
		/** no syntax hints, only the preview once something is typed (small spaces) */
		compact?: boolean;
		/** focus the box when it appears (e.g. in the sticky notes panel) */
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
		compact = false,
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

	const parsed = $derived(parseCapture(text, today));
	const hints = $derived(
		(compact
			? [
					['[]', 'to-do'],
					['?', 'question'],
					['/', 'format']
				]
			: [
					['[]', 'to-do'],
					['?', 'question'],
					['#', 'project'],
					['@', 'date'],
					['+', 'tag'],
					['/', 'format']
				]) as [string, string][]
	);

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
		if (!uploading && parsed.length) form?.requestSubmit();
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
		'rounded-xl border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10',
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
			placeholder={placeholder ??
				(target
					? 'Write something…'
					: defaultDay
						? `Add to ${dayLabel(defaultDay, today)}…`
						: "What's on your mind?")}
			class="max-h-[420px] min-h-12 overflow-y-auto py-3 pr-30 pl-11 text-[15px]"
			onsubmit={save}
			oninput={() => (error = '')}
			oncancel={() => (document.activeElement as HTMLElement | null)?.blur()}
		/>
		<PenLine
			class="pointer-events-none absolute top-4 left-4 size-4 text-muted-foreground"
			aria-hidden="true"
		/>
		<div class="absolute top-2.5 right-2.5 flex items-center gap-1">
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
				size="icon-sm"
				disabled={pending || uploading > 0 || parsed.length === 0}
				aria-label="Save"
				title="Save (Enter)"
			>
				{#if pending}<LoaderCircle class="animate-spin" />{:else}<CornerDownLeft />{/if}
			</Button>
		</div>
	</div>

	<!-- What will be saved, or how to use it: only while writing, to keep the page calm -->
	<div
		id={helpId}
		class="@container flex h-9 items-center gap-3 overflow-hidden border-t border-border/60 px-4 text-xs whitespace-nowrap text-muted-foreground"
	>
		{#if defaultDay}
			<span class="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground">
				on {dayLabel(defaultDay, today)}
			</span>
		{/if}
		{#if target}
			<span
				class="inline-flex items-center gap-1 rounded-full bg-primary/10 py-0.5 pr-1 pl-2 font-medium text-primary"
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
			{#each hints as [mark, what] (mark)}
				<span><span class="font-mono text-foreground/70">{mark}</span> {what}</span>
			{/each}
			{#if !compact}
				<span class="ml-auto hidden text-muted-foreground/80 @3xl:inline">⇧↵ new line</span>
			{/if}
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
</form>
