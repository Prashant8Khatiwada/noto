<script lang="ts">
	// "I'm stuck here": the person's own AI suggests two or three small steps for this stop.
	// They're put on the road only once picked, before what's still to do there.
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { resolve } from '$app/paths';
	import { askAi } from '#lib/components/ai/ask.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { postRoad } from './post.js';

	let { road, stop }: { road: string; stop: string } = $props();

	let busy = $state(false);
	let steps = $state<string[] | null>(null);
	let picked = $state<string[]>([]);
	let why = $state('');
	let before: string[] = [];

	async function ask() {
		busy = true;
		const res = await askAi<{ steps: string[] }>(resolve('/(app)/ai/stuck'), {
			road,
			stop,
			why,
			not: before.slice(-12)
		});
		busy = false;
		if (!res) return;
		steps = res.steps;
		picked = [...res.steps];
		before.push(...res.steps);
	}
	async function add() {
		busy = true;
		const n = picked.length;
		const done = await postRoad(
			resolve('/(app)/roadmap/[id]', { id: road }),
			'steps',
			{ stop, steps: JSON.stringify(steps?.filter((s) => picked.includes(s))) },
			n === 1 ? 'One small step is on the road' : `${n} small steps are on the road`
		);
		busy = false;
		if (done) close();
	}
	function close() {
		steps = null;
		why = '';
		before = [];
	}
</script>

{#if !steps}
	<Button variant="ghost" size="sm" class="text-muted-foreground" disabled={busy} onclick={ask}>
		<Sparkles class={busy ? 'animate-pulse' : undefined} />
		{busy ? 'Looking for a way…' : 'I’m stuck here'}
	</Button>
{:else}
	<div
		class="-mx-1 mt-1 w-[calc(100%+0.5rem)] rounded-xl border bg-card px-5 py-4 text-foreground"
		aria-live="polite"
	>
		{#if steps.length}
			<p class="font-hand text-lg leading-7 text-primary">Start smaller</p>
			<ul class="mt-2 grid gap-2">
				{#each steps as step (step)}
					<li>
						<label class="flex cursor-pointer items-start gap-3 text-[15px] leading-6">
							<Checkbox
								class="mt-1"
								bind:checked={
									() => picked.includes(step),
									(on) => (picked = on ? [...picked, step] : picked.filter((x) => x !== step))
								}
							/>
							<span class="min-w-0">{step}</span>
						</label>
					</li>
				{/each}
			</ul>
			<div class="mt-4 flex gap-2">
				<Button size="sm" disabled={busy || !picked.length} onclick={add}>Put on the road</Button>
				<Button size="sm" variant="ghost" onclick={close}>No thanks</Button>
			</div>
		{:else}
			<p class="leading-6 text-muted-foreground">Nothing smaller came up. Say what’s in the way:</p>
		{/if}
		<form
			class="mt-4 flex gap-2 border-t pt-4"
			onsubmit={(e) => {
				e.preventDefault();
				void ask();
			}}
		>
			<Input
				bind:value={why}
				maxlength={500}
				placeholder="Not it? What’s in the way?"
				aria-label="What’s in the way"
				autocomplete="off"
			/>
			<Button type="submit" variant="outline" disabled={busy}>
				{busy ? 'Looking…' : 'Try again'}
			</Button>
		</form>
	</div>
{/if}
