<script lang="ts">
	// Deleting a project, wherever it's done: first what of it to keep. Everything is ticked
	// to begin with, so nothing is lost by being quick.
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { deserialize } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { KEEP, type Contents, type Keep } from '#lib/activity.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';

	type Props = { open: boolean; project: { slug: string; title: string } };
	let { open = $bindable(), project }: Props = $props();

	const href = $derived(resolve('/(app)/projects/[slug]', { slug: project.slug }));
	let has = $state<Contents | null>(null);
	let keep = $state<Record<Keep, boolean>>({
		roadmap: true,
		notes: true,
		decisions: true,
		todos: true
	});
	let busy = $state(false);

	$effect(() => {
		if (!open) return;
		has = null;
		keep = { roadmap: true, notes: true, decisions: true, todos: true };
		void load(href);
	});
	async function load(from: string) {
		const res = await fetch(`${from}/contents`).catch(() => null);
		if (res?.ok && !res.redirected) has = (await res.json()) as Contents;
		else {
			open = false;
			toast.error('That did not work. Try again.');
		}
	}

	const road = $derived(!!has?.road && !has.roadOnly);
	// the road's own to-dos go where it goes, so they're only a question without it
	const todos = $derived(has ? has.todos + (road && keep.roadmap ? 0 : has.roadTodos) : 0);
	const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	const rows = $derived(
		has
			? [
					...(road
						? [
								{
									id: 'roadmap' as const,
									label: 'The roadmap',
									hint: has.published
										? 'With its pages and what you ticked off. It stays public too.'
										: 'With its pages and what you ticked off.'
								}
							]
						: []),
					...(has.notes
						? [{ id: 'notes' as const, label: count(has.notes, 'note', 'notes'), hint: '' }]
						: []),
					...(has.decisions
						? [
								{
									id: 'decisions' as const,
									label: count(has.decisions, 'decision', 'decisions'),
									hint: ''
								}
							]
						: []),
					...(todos
						? [
								{
									id: 'todos' as const,
									label: count(todos, 'to-do or question', 'to-dos and questions'),
									hint: ''
								}
							]
						: [])
				]
			: []
	);
	const kept = $derived(rows.filter((r) => keep[r.id]).length);
	const keepsRoad = $derived(road && keep.roadmap);
	const name = $derived(has?.roadOnly ? 'roadmap' : 'project');

	const setAll = (on: boolean) => {
		for (const k of KEEP) keep[k] = on;
	};

	async function remove() {
		busy = true;
		const body = new FormData();
		body.set('confirm', '1');
		body.set('chosen', '1');
		for (const k of KEEP) if (keep[k]) body.append('keep', k);
		try {
			const res = await fetch(`${href}?/delete`, {
				method: 'POST',
				body,
				headers: { 'x-sveltekit-action': 'true' }
			});
			const result = deserialize(await res.text());
			if (result.type !== 'redirect') throw new Error('Not deleted');
			open = false;
			const done = keepsRoad
				? 'Project deleted. Its roadmap is under Roadmap.'
				: `${name === 'roadmap' ? 'Roadmap' : 'Project'} deleted`;
			// on the list: stay where you are
			if (page.route.id === '/(app)/projects') await invalidateAll();
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- a server redirect
			else await goto(result.location, { invalidateAll: true });
			toast.success(done);
		} catch {
			toast.error('That did not work. Try again.');
		}
		busy = false;
	}
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Delete “{project.title}”?</AlertDialog.Title>
			<AlertDialog.Description>
				{#if !has}
					Looking at what’s in it…
				{:else if rows.length}
					Tick what you want to keep. The rest is deleted for good.
				{:else if has.published}
					It goes for good, and so does its public page.
				{:else}
					It goes for good.
				{/if}
			</AlertDialog.Description>
		</AlertDialog.Header>
		{#if rows.length}
			<div>
				<ul class="divide-y rounded-xl border bg-card" aria-label="What to keep">
					{#each rows as row (row.id)}
						<li>
							<label class="flex cursor-pointer items-start gap-3 px-4 py-3">
								<Checkbox bind:checked={keep[row.id]} disabled={busy} class="mt-1" />
								<span class="min-w-0 text-[15px] leading-6">
									{row.label}
									{#if row.hint}
										<span class="block text-sm text-muted-foreground">{row.hint}</span>
									{/if}
								</span>
							</label>
						</li>
					{/each}
				</ul>
				{#if rows.length > 1}
					<Button
						variant="ghost"
						size="sm"
						class="mt-1 -ml-1 text-muted-foreground"
						disabled={busy}
						onclick={() => setAll(!kept)}
					>
						{kept ? 'Keep nothing' : 'Keep everything'}
					</Button>
				{/if}
				{#if road && has?.published && !keep.roadmap}
					<p class="mt-2 px-1 text-sm text-destructive">Its public page goes too.</p>
				{/if}
			</div>
		{/if}
		<AlertDialog.Footer>
			<AlertDialog.Cancel disabled={busy}>Cancel</AlertDialog.Cancel>
			<Button variant="destructive" disabled={!has || busy} onclick={remove}>
				{#if busy}<LoaderCircle class="animate-spin" />{/if}
				{rows.length && !kept ? 'Delete everything' : `Delete ${name}`}
			</Button>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
