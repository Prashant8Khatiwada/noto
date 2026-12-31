<script lang="ts">
	// Settings, all on one page: each line says how it's set now, and leads to where it's changed.
	import { setMode, userPrefersMode } from 'mode-watcher';
	import { resolve } from '$app/paths';
	import { providerInfo, type AiProviderName } from '#lib/ai/providers.js';
	import { look } from '#lib/components/reader/look.svelte.js';
	import { themeOf } from '#lib/reading.js';
	import PageHeader from './PageHeader.svelte';
	import Picker from './Picker.svelte';
	import Section from './Section.svelte';
	import SettingLink from './SettingLink.svelte';

	type Props = {
		user: { name: string | null; email: string };
		devices: number;
		reminders: { emailDigest: boolean; digestHour: number; weekEmail: boolean; weekDay: number };
		ai: { provider: AiProviderName; model: string } | null;
		connected: string[];
	};
	let { user, devices, reminders, ai, connected }: Props = $props();

	const settings = resolve('/(app)/settings');
	const account = resolve('/(app)/account');
	const looks = [
		{ value: 'light', label: 'Light' },
		{ value: 'dark', label: 'Dark' },
		{ value: 'system', label: 'Same as my device' }
	];
	const hour = $derived(
		new Date(2026, 0, 1, reminders.digestHour).toLocaleTimeString([], {
			hour: 'numeric',
			minute: '2-digit'
		})
	);
	const day = $derived(
		['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][
			reminders.weekDay
		]
	);
	const mails = $derived(
		[
			reminders.emailDigest && `Every day at ${hour}`,
			reminders.weekEmail && `${reminders.emailDigest ? 'a' : 'A'} look back on ${day}`
		].filter(Boolean)
	);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
<div class="mx-auto max-w-4xl pt-2 md:pt-4">
	<PageHeader title="Settings" />
	<div class="grid gap-12">
		<Section title="You">
			<ul class="divide-y border-y">
				<SettingLink label="Account" now="{user.name ?? ''} · {user.email}" on href={account} />
				<SettingLink
					label="Password and devices"
					now={devices === 1 ? 'Signed in on this device only' : `Signed in on ${devices} devices`}
					on
					href="{account}#security"
				/>
				<SettingLink label="Light or dark" now="How Sketchroad looks here">
					{#snippet control()}
						<Picker
							label="Light or dark"
							class="w-44 max-sm:w-32"
							bind:value={() => userPrefersMode.current, (v) => setMode(v)}
							options={looks}
						/>
					{/snippet}
				</SettingLink>
				<SettingLink
					label="Reading"
					now={themeOf(look.theme).name}
					on={look.theme !== 'app'}
					href="{settings}?section=reading"
				/>
				<SettingLink
					label="Reminders"
					now={mails.length ? mails.join(', ') : 'No emails'}
					on={mails.length > 0}
					href="{settings}?section=reminders"
				/>
			</ul>
		</Section>
		<Section title="AI">
			<ul class="divide-y border-y">
				<SettingLink
					label="ChatGPT & Claude"
					now={connected.length
						? `${connected.join(', ')} connected`
						: 'Save plans here right from the chat'}
					on={connected.length > 0}
					href={resolve('/(app)/connections')}
				/>
				<SettingLink
					label="AI assistant"
					now={ai
						? `${providerInfo[ai.provider].label} · ${ai.model}`
						: 'Off. Works with a key of your own'}
					on={!!ai}
					href="{settings}?section=ai"
				/>
			</ul>
		</Section>
		<Section title="Your notes">
			<ul class="divide-y border-y">
				<SettingLink
					label="Your data"
					now="Download everything, or bring in files"
					href="{settings}?section=data"
				/>
				<SettingLink
					label="API & webhooks"
					now="For programmers: use your notes in other programs"
					href={resolve('/(app)/developers')}
				/>
			</ul>
		</Section>
	</div>
</div>
