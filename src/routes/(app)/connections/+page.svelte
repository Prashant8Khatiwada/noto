<script lang="ts">
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import ConnectSteps from '#lib/components/app/ConnectSteps.svelte';
	import SettingsSection from '#lib/components/app/SettingsSection.svelte';
	import SettingsShell from '#lib/components/app/SettingsShell.svelte';
	import { LOCAL_APP } from '#lib/connections.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<SettingsShell
	title="ChatGPT & Claude"
	description="Connect the AI you already talk to. Tell it to save a plan, and it’s here as a roadmap, with nothing to copy and no key needed."
>
	{#if data.connections.length}
		<SettingsSection title="Connected">
			{#each data.connections as c (c.id)}
				{@const name = c.app === LOCAL_APP ? c.client.name : c.app}
				<div class="flex items-center gap-4">
					<span class="min-w-0 flex-1">
						<span class="block truncate text-[15px] font-medium">{name}</span>
						<span class="mt-0.5 block text-sm text-muted-foreground">
							{#if c.app === LOCAL_APP}On your computer ·
							{/if}{c.scopes.includes('write') ? '' : 'Only looks · '}connected {timeAgo(
								c.createdAt
							)}{c.lastUsedAt ? `, last used ${timeAgo(c.lastUsedAt)}` : ''}
						</span>
					</span>
					<ConfirmAction
						action="?/end"
						label="Disconnect"
						question="Disconnect {name}?"
						description="It can’t see or add anything here from then on. What it saved stays."
						confirmLabel="Disconnect"
						success="Disconnected"
					>
						<input type="hidden" name="id" value={c.id} />
					</ConfirmAction>
				</div>
			{/each}
		</SettingsSection>
	{/if}
	<SettingsSection
		title={data.connections.length ? 'Connect another' : 'How to connect'}
		description="Once, for each assistant. It takes a minute."
	>
		<ConnectSteps address={data.address} />
	</SettingsSection>
</SettingsShell>
