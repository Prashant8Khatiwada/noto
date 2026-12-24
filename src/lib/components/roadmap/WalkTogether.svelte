<script lang="ts">
	// Who's on this road: how far everyone is, and a wave to them. For its owner also the
	// link to come along. Under the road, both on the owner's page and on the others'.
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Hand from '@lucide/svelte/icons/hand';
	import X from '@lucide/svelte/icons/x';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { Person } from '#lib/server/repositories/walking.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import PersonMark from './PersonMark.svelte';

	type Props = {
		/** the page whose actions are used */
		path: string;
		people: Person[];
		/** the owner's: the invitation, null while it's off */
		invite?: { token: string | null };
	};
	let { path, people, invite }: Props = $props();

	const url = $derived(
		invite?.token ? page.url.origin + resolve('/walk/[token]', { token: invite.token }) : ''
	);
	let copied = $state(false);
	async function copy() {
		await navigator.clipboard.writeText(url);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}

	// the others move while you look at it
	onMount(() => {
		const look = setInterval(() => {
			if (people.length > 1 && !document.hidden) void invalidateAll();
		}, 30_000);
		return () => clearInterval(look);
	});

	let removing = $state<Record<string, HTMLFormElement | undefined>>({});
	async function remove(p: Person) {
		const yes = await confirm({
			title: `Take ${p.name} off this road?`,
			description: 'They can’t see it any more, and what they ticked is gone.',
			confirmLabel: 'Take them off',
			destructive: true
		});
		if (yes) removing[p.id]?.requestSubmit();
	}
	const place = (p: Person) =>
		p.arrived ? 'got there' : p.next ? `on the way to ${p.next}` : 'at the start';
</script>

{#if people.length || invite}
	<Section
		title="Walking together"
		count={people.length || undefined}
		class={cn(!people.length && 'max-w-2xl')}
	>
		{#snippet action()}
			{#if !invite}
				<ConfirmAction
					action="{path}?/leave"
					label="Leave this road"
					question="Leave this road?"
					description="What you ticked off is gone, and you need the link to come back."
					confirmLabel="Leave"
				/>
			{:else if url}
				<Form action="{path}?/closeInvite" success="The link is off">
					<Button type="submit" variant="ghost" size="sm" class="text-muted-foreground">
						Turn the link off
					</Button>
				</Form>
			{/if}
		{/snippet}
		{#if people.length}
			<ul class="max-w-3xl divide-y border-y">
				{#each people as p (p.id)}
					<li class="flex items-center gap-4 py-3">
						<PersonMark name={p.name} me={p.me} class="size-9 shrink-0" />
						<div class="min-w-0 flex-1">
							<p class="leading-6">
								<span class="font-medium">{p.me ? 'You' : p.name}</span>
								<span class="text-muted-foreground">
									{p.arrived ? '' : p.me ? 'are' : 'is'}
									{place(p)}
								</span>
							</p>
							{#if p.waved}
								<p class="font-hand text-[15px] leading-6 text-primary">
									{p.name} waved at you, {timeAgo(p.waved)}
								</p>
							{:else if p.reached}
								<p class="truncate text-sm text-muted-foreground">
									Reached {p.reached.title}, {timeAgo(p.reached.at)}
								</p>
							{/if}
						</div>
						{#if !p.me}
							<form method="POST" action="{path}?/wave" use:enhance>
								<input type="hidden" name="walker" value={p.id} />
								<Button
									type="submit"
									variant="ghost"
									size="sm"
									class="group/wave text-muted-foreground"
									disabled={p.greeted}
								>
									<Hand
										class="transition-transform group-hover/wave:rotate-12 motion-reduce:transition-none"
									/>
									{p.greeted ? 'Waved' : p.waved ? 'Wave back' : 'Wave'}
								</Button>
							</form>
							{#if invite}
								<form bind:this={removing[p.id]} method="POST" action="{path}?/takeOff" use:enhance>
									<input type="hidden" name="walker" value={p.id} />
									<Button
										variant="ghost"
										size="icon-sm"
										class="text-muted-foreground"
										aria-label="Take {p.name} off this road"
										onclick={() => remove(p)}
									>
										<X />
									</Button>
								</form>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if url}
			<div class={cn('max-w-xl', people.length && 'mt-5')}>
				<div class="flex gap-2">
					<Input
						readonly
						value={url}
						aria-label="Link to walk along"
						onfocus={(e: FocusEvent) => (e.currentTarget as HTMLInputElement).select()}
					/>
					<Button variant="outline" onclick={copy}>
						{#if copied}<Check /> Copied{:else}<Copy /> Copy{/if}
					</Button>
				</div>
				<p class="mt-2 text-sm leading-6 text-muted-foreground">
					Send it to who should come along. They see this road and its pages, and everyone sees how
					far the others are. Your days, notes and other to-dos stay yours.
				</p>
			</div>
		{:else if invite}
			<div class={cn(people.length && 'mt-5')}>
				{#if !people.length}
					<p class="mb-3 leading-7 text-pretty text-muted-foreground">
						Take someone along. You both walk the same road, each at your own pace, and see how far
						the other one is.
					</p>
				{/if}
				<Form action="{path}?/invite">
					<SubmitButton variant="outline">
						{people.length ? 'Invite someone else' : 'Invite someone'}
					</SubmitButton>
				</Form>
			</div>
		{/if}
	</Section>
{/if}
