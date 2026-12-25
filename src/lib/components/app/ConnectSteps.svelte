<script lang="ts">
	// How to connect ChatGPT, Claude or Claude Code, and what to say then. Shown in Settings
	// and, for everybody, at /connect.
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';

	let { address }: { address: string } = $props();

	const local = $derived(/^http:/.test(address));
	const ways = $derived([
		{
			name: 'Claude',
			steps: [
				'In Claude, open Settings, then Connectors.',
				'Choose “Add custom connector” and paste the address.',
				'Press Connect, and say yes on the page that opens here.'
			]
		},
		{
			name: 'ChatGPT',
			steps: [
				'Go to chatgpt.com/plugins, press the plus, then “Add custom MCP server”.',
				'Name it Sketchroad, paste the address, choose OAuth, then “Create as a plugin”.',
				'Say yes on the page that opens here. In a new chat, type @ and pick Sketchroad.'
			]
		},
		{
			name: 'Claude Code',
			steps: ['Run this in a terminal, then type /mcp in Claude Code to sign in.'],
			code: `claude mcp add --transport http sketchroad ${address}`
		}
	]);
	const say = [
		'Save this plan to Sketchroad as a roadmap.',
		'Put the open questions from this chat in my Lisbon project.',
		'What’s next on my roads?',
		'I finished the first stop, tick it off.'
	];

	let copied = $state('');
	async function copy(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = text;
			setTimeout(() => (copied = ''), 2000);
		} catch {
			toast.error('Your browser did not allow copying.');
		}
	}
</script>

{#snippet box(text: string, label: string)}
	<div class="flex items-center gap-2 rounded-lg border bg-muted/40 py-1.5 pr-1.5 pl-3.5">
		<code class="min-w-0 flex-1 overflow-x-auto font-mono text-sm whitespace-nowrap">{text}</code>
		<Button size="sm" variant="outline" aria-label={label} onclick={() => copy(text)}>
			{#if copied === text}<Check /> Copied{:else}<Copy /> Copy{/if}
		</Button>
	</div>
{/snippet}

<div class="grid grid-cols-[minmax(0,1fr)] gap-10">
	<div>
		<h2 class="mb-3 text-base font-semibold">The address</h2>
		{@render box(address, 'Copy the address')}
		{#if local}
			<p class="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
				This one is only on your computer: Claude Code can reach it, but Claude and ChatGPT need
				Sketchroad to be online, at an address that starts with https.
			</p>
		{/if}
	</div>

	{#each ways as w (w.name)}
		<section>
			<h2 class="mb-3 text-base font-semibold">{w.name}</h2>
			<ol class="grid gap-2.5 text-[15px] leading-7">
				{#each w.steps as s, i (s)}
					<li class="flex gap-3">
						{#if w.steps.length > 1}
							<span
								class="w-4 shrink-0 font-hand text-lg leading-7 text-primary"
								aria-hidden="true"
							>
								{i + 1}
							</span>
						{/if}
						{s}
					</li>
				{/each}
			</ol>
			{#if w.code}<div class="mt-3">{@render box(w.code, 'Copy the command')}</div>{/if}
		</section>
	{/each}

	<section>
		<h2 class="mb-1 text-base font-semibold">Then just say it</h2>
		<p class="mb-3 text-sm leading-6 text-muted-foreground">
			In any chat, in your own words. For example:
		</p>
		<ul class="grid gap-1.5 font-hand text-lg leading-8">
			{#each say as s (s)}<li>“{s}”</li>{/each}
		</ul>
	</section>
</div>
