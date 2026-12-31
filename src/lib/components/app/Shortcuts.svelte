<script lang="ts">
	// Keyboard shortcuts for the whole app, and the "?" list of them.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Kbd } from '#lib/components/ui/kbd/index.js';
	import { ui } from './ui-state.svelte.js';

	const jumps: Record<string, string> = {
		t: resolve('/(app)/today'),
		r: resolve('/(app)/roadmap'),
		e: resolve('/(app)/discover'),
		j: resolve('/(app)/journal'),
		o: resolve('/(app)/open-loops'),
		p: resolve('/(app)/projects'),
		d: resolve('/(app)/decisions'),
		k: resolve('/(app)/knowledge'),
		a: resolve('/(app)/knowledge/ask'),
		i: resolve('/(app)/import'),
		c: resolve('/(app)/import'),
		s: resolve('/(app)/settings')
	};

	const list: [string, string][] = [
		['⌘ K', 'Search, go anywhere, run anything'],
		['/', 'The same'],
		['⌘ J', 'Sticky notes, open or closed'],
		['C', 'Write something (the box on the page)'],
		['G then T', 'Today'],
		['G then R', 'Roadmap'],
		['G then E', 'Explore'],
		['G then J', 'Journal'],
		['G then O', 'Open loops'],
		['G then P', 'Projects'],
		['G then D', 'Decisions'],
		['G then K', 'Knowledge'],
		['G then A', 'Ask your notes, or anything'],
		['G then I', 'Import a chat'],
		['Alt ← / →', 'Previous / next day (on Today)'],
		['?', 'This list']
	];

	let waitingForG = 0;

	const typing = (t: EventTarget | null) =>
		t instanceof HTMLElement &&
		(t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

	function onkeydown(e: KeyboardEvent) {
		if (e.isComposing) return;
		const key = e.key.toLowerCase();
		if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
			if (key === 'k') {
				e.preventDefault();
				ui.palette = !ui.palette;
			} else if (key === 'j') {
				e.preventDefault();
				ui.palette = false;
				ui.notes = !ui.notes;
			}
			return;
		}
		if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
		if (
			document.querySelector('[role=dialog][data-state=open],[role=alertdialog][data-state=open]')
		)
			return;

		if (waitingForG && Date.now() - waitingForG < 1200 && jumps[key]) {
			e.preventDefault();
			waitingForG = 0;
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above
			void goto(jumps[key]);
			return;
		}
		waitingForG = key === 'g' ? Date.now() : 0;
		if (key === 'c') {
			const box = document.querySelector<HTMLElement>(
				'main [role=textbox][aria-label="Capture a note, to-do or question"]'
			);
			if (box) {
				e.preventDefault();
				box.focus();
			}
		} else if (e.key === '/') {
			e.preventDefault();
			ui.palette = true;
		} else if (e.key === '?') {
			e.preventDefault();
			ui.shortcuts = true;
		}
	}
</script>

<svelte:window {onkeydown} />

<Dialog.Root bind:open={ui.shortcuts}>
	<Dialog.Content size="sm">
		<Dialog.Header>
			<Dialog.Title>Keyboard shortcuts</Dialog.Title>
			<Dialog.Description>On Windows and Linux, use Ctrl for ⌘.</Dialog.Description>
		</Dialog.Header>
		<dl class="grid gap-2">
			{#each list as [keys, what] (keys)}
				<div class="flex items-center justify-between gap-4">
					<dt class="text-muted-foreground">{what}</dt>
					<dd class="flex shrink-0 gap-1">
						{#each keys.split(' ') as k, i (i)}
							{#if k === 'then'}<span class="text-xs text-muted-foreground">then</span>{:else}<Kbd>
									{k}
								</Kbd>{/if}
						{/each}
					</dd>
				</div>
			{/each}
		</dl>
	</Dialog.Content>
</Dialog.Root>
