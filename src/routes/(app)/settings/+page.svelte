<script lang="ts">
	import { applyAction, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import ShieldCheck from '@lucide/svelte/icons/shield-check';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { resolve } from '$app/paths';
	import HardDrive from '@lucide/svelte/icons/hard-drive';
	import FileText from '@lucide/svelte/icons/file-text';
	import FileJson from '@lucide/svelte/icons/file-json';
	import Upload from '@lucide/svelte/icons/upload';
	import Bell from '@lucide/svelte/icons/bell';
	import BellOff from '@lucide/svelte/icons/bell-off';
	import Eye from '@lucide/svelte/icons/eye';
	import Send from '@lucide/svelte/icons/send';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { loadNotify, notify, setNotify } from '#lib/components/app/notify.svelte.js';
	import { onMount } from 'svelte';
	import ComboField from '#lib/components/app/ComboField.svelte';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import { AI_PROVIDERS, providerInfo, type AiProviderName } from '#lib/ai/providers.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	let provider = $state<AiProviderName>(data.ai?.provider ?? 'ANTHROPIC');
	// svelte-ignore state_referenced_locally
	let model = $state(data.ai?.model ?? providerInfo.ANTHROPIC.suggested[0]);
	let key = $state('');
	let pending = $state<'save' | 'test' | null>(null);
	let tested = $state<{ models: string[]; modelFound: boolean } | null>(null);

	const info = $derived(providerInfo[provider]);
	// the saved key only counts for the provider it belongs to
	const hasSavedKey = $derived(!!data.ai && data.ai.provider === provider);
	const models = $derived([...new Set([...info.suggested, ...(tested?.models ?? [])])]);

	function changeProvider(p: AiProviderName) {
		provider = p;
		tested = null;
		model = p === data.ai?.provider ? data.ai.model : (providerInfo[p].suggested[0] ?? '');
	}

	const hours = Array.from({ length: 24 }, (_, h) => ({
		value: String(h),
		label: new Date(2026, 0, 1, h).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
	}));
	onMount(loadNotify);
</script>

<svelte:head><title>Settings · Noto</title></svelte:head>

<PageHeader title="Settings" />

<div class="grid max-w-3xl gap-8">
	<section class="rounded-xl border bg-card" aria-labelledby="ai-title">
		<div class="border-b p-5">
			<h2 id="ai-title" class="flex items-center gap-2 font-semibold">
				<Sparkles class="size-4 text-primary" /> AI assistant
				<span class="text-xs font-normal text-muted-foreground">optional</span>
			</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				Use your own Anthropic, OpenAI or Gemini key to tidy up what you capture, suggest checklist
				steps, sum up where a project stands, spot decisions in your notes, and sort out pasted
				conversations. AI only suggests: nothing is saved until you confirm it. Everything else
				works without it.
			</p>
			{#if data.ai}
				<p
					class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success"
				>
					<CircleCheck class="size-3.5" />
					On · {providerInfo[data.ai.provider].label} · {data.ai.model} · key ending {data.ai
						.keyLast4}
				</p>
			{/if}
		</div>

		{#if !data.encryptionReady}
			<p class="flex items-start gap-2 p-5 text-sm text-destructive">
				<TriangleAlert class="mt-0.5 size-4 shrink-0" />
				AI keys can't be stored until the server has an ENCRYPTION_KEY set.
			</p>
		{:else}
			<form
				method="POST"
				action="?/saveAi"
				class="grid gap-4 p-5"
				use:enhance={({ action }) => {
					const test = action.search.includes('testAi');
					pending = test ? 'test' : 'save';
					return async ({ result }) => {
						pending = null;
						if (result.type === 'success') {
							if (test) {
								tested = (result.data as { aiTest: typeof tested }).aiTest;
							} else {
								key = '';
								toast.success('AI settings saved');
								await invalidateAll();
							}
						}
						// failures land in `form` and show below; redirects go to /login
						if (result.type !== 'success') await applyAction(result);
					};
				}}
			>
				<label class="grid gap-1.5 text-sm font-medium">
					Provider
					<Picker
						name="provider"
						class="w-full sm:w-64"
						bind:value={() => provider, changeProvider}
						options={AI_PROVIDERS.map((p) => ({ value: p, label: providerInfo[p].label }))}
					/>
				</label>

				<label class="grid gap-1.5 text-sm font-medium">
					<span class="flex items-baseline justify-between gap-2">
						API key
						<!-- eslint-disable svelte/no-navigation-without-resolve -- external site -->
						<a
							href={info.keyUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="text-xs font-normal text-primary hover:underline"
						>
							Get a key
						</a>
						<!-- eslint-enable svelte/no-navigation-without-resolve -->
					</span>
					<div class="relative">
						<KeyRound
							class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							name="key"
							type="password"
							bind:value={key}
							autocomplete="off"
							spellcheck="false"
							class="pl-8 font-mono"
							placeholder={hasSavedKey
								? `Saved, ending ${data.ai?.keyLast4}. Leave empty to keep it.`
								: info.keyHint}
						/>
					</div>
					<span class="flex items-center gap-1 text-xs font-normal text-muted-foreground">
						<ShieldCheck class="size-3.5" /> Stored encrypted. Only the last 4 characters are ever shown.
					</span>
				</label>

				<label class="grid gap-1.5 text-sm font-medium">
					Model
					<ComboField
						name="model"
						bind:value={model}
						suggestions={models}
						inputClass="font-mono"
						placeholder={info.suggested.length
							? info.suggested[0]
							: 'Press “Check key” to list your models'}
					/>
				</label>

				{#if form && 'ai' in form && form.ai}
					<p class="flex items-start gap-2 text-sm text-destructive" role="alert">
						<TriangleAlert class="mt-0.5 size-4 shrink-0" />
						{form.ai}
					</p>
				{:else if tested}
					<p class="flex items-start gap-2 text-sm" role="status">
						{#if tested.modelFound}
							<CircleCheck class="mt-0.5 size-4 shrink-0 text-success" />
							The key works. {tested.models.length} models available; pick one from the list.
						{:else}
							<TriangleAlert class="mt-0.5 size-4 shrink-0 text-warning" />
							The key works, but “{model}” isn’t one of its models. Pick one from the list.
						{/if}
					</p>
				{/if}

				<div class="flex flex-wrap items-center gap-2">
					<Button type="submit" disabled={pending !== null}>
						{#if pending === 'save'}<LoaderCircle class="animate-spin" />{/if} Save
					</Button>
					<Button type="submit" variant="outline" formaction="?/testAi" disabled={pending !== null}>
						{#if pending === 'test'}<LoaderCircle class="animate-spin" />{/if} Check key
					</Button>
				</div>
			</form>

			{#if data.ai}
				<div class="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm">
					<span class="text-muted-foreground">Turn AI off and delete the saved key.</span>
					<ConfirmAction
						action="?/removeAi"
						label="Remove key"
						question="Remove your AI key?"
						description="The key is deleted and the AI buttons disappear. You can add a key again any time."
						confirmLabel="Remove"
						success="Key removed"
					/>
				</div>
			{/if}
		{/if}
	</section>

	<section class="rounded-xl border bg-card" aria-labelledby="reminders-title">
		<div class="border-b p-5">
			<h2 id="reminders-title" class="flex items-center gap-2 font-semibold">
				<Bell class="size-4 text-primary" /> Reminders
			</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				A short morning note with what's on today, what slipped, and decisions to look at again.
				Nothing is sent on empty days.
			</p>
		</div>
		<Form action="?/saveReminders" success="Reminders saved" class="grid gap-4 border-b p-5">
			<label class="flex items-start gap-3 text-sm">
				<Checkbox name="emailDigest" checked={data.reminders.emailDigest} class="mt-0.5" />
				<span>
					<span class="font-medium">Email me a daily digest</span>
					<span class="block text-muted-foreground">
						{#if data.emailReady}
							Sent to {data.user.email}.
						{:else}
							Email isn't set up on this server yet, so nothing will be sent. The browser nudge
							below works without it.
						{/if}
					</span>
				</span>
			</label>
			<Field label="At" hint="your time, {data.reminders.timeZone}">
				<Picker
					name="digestHour"
					class="w-40"
					value={String(data.reminders.digestHour)}
					options={hours}
				/>
			</Field>
			{#if form && 'remindersError' in form}
				<p class="text-sm text-destructive" role="alert">{form.remindersError}</p>
			{:else if form && 'digestSent' in form}
				<p class="text-sm text-success" role="status">Sent. Check your inbox.</p>
			{/if}
			<div class="flex flex-wrap gap-2">
				<SubmitButton>Save</SubmitButton>
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file, resolved -->
				<Button variant="outline" href={resolve('/(app)/settings/digest')} target="_blank">
					<Eye /> Preview today's digest
				</Button>
				{#if data.emailReady}
					<Button variant="ghost" type="submit" formaction="?/sendDigest">
						<Send /> Send it to me now
					</Button>
				{/if}
			</div>
		</Form>
		<div class="flex flex-wrap items-center gap-3 p-5 text-sm">
			<span class="min-w-0 flex-1">
				<span class="font-medium">Browser nudge</span>
				<span class="block text-muted-foreground">
					{#if notify.permission === 'unsupported'}
						This browser can't show notifications.
					{:else if notify.permission === 'denied'}
						Notifications are blocked for this site in your browser settings.
					{:else}
						While Noto is open in a tab, a notification at the same hour if anything is due. Only in
						this browser.
					{/if}
				</span>
			</span>
			{#if notify.permission !== 'unsupported' && notify.permission !== 'denied'}
				<Button
					variant={notify.enabled ? 'outline' : 'default'}
					onclick={() => setNotify(!notify.enabled)}
					aria-pressed={notify.enabled}
				>
					{#if notify.enabled}<BellOff /> Turn off{:else}<Bell /> Turn on{/if}
				</Button>
			{/if}
		</div>
	</section>

	<section class="rounded-xl border bg-card" aria-labelledby="data-title">
		<div class="border-b p-5">
			<h2 id="data-title" class="flex items-center gap-2 font-semibold">
				<HardDrive class="size-4 text-primary" /> Your data
			</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				Everything you write is yours. Download it any time, or bring in notes from other apps.
			</p>
		</div>
		<div class="grid gap-3 border-b p-5">
			<h3 class="text-sm font-medium">Download everything</h3>
			<div class="flex flex-wrap gap-2">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- file downloads, resolved -->
				<Button variant="outline" href="{resolve('/(app)/settings/export')}?format=md" download>
					<FileText /> Markdown
				</Button>
				<Button variant="outline" href="{resolve('/(app)/settings/export')}?format=json" download>
					<FileJson /> JSON
				</Button>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
			<p class="text-xs text-muted-foreground">
				Markdown is easy to read anywhere; JSON keeps every detail, for other tools.
			</p>
		</div>
		<Form action="?/importNotes" enctype="multipart/form-data" reset class="grid gap-4 p-5">
			<h3 class="text-sm font-medium">Import notes</h3>
			<Field label="Files" hint=".md or .txt, up to 20">
				<Input
					type="file"
					name="files"
					multiple
					accept=".md,.markdown,.txt,text/plain,text/markdown"
				/>
			</Field>
			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="Each file becomes">
					<Picker
						name="mode"
						value="notes"
						options={[
							{ value: 'notes', label: 'One note' },
							{ value: 'lines', label: 'One item per line' }
						]}
					/>
				</Field>
				<Field label="Project" hint="optional">
					<Picker
						name="threadId"
						value=""
						options={[
							{ value: '', label: 'No project' },
							...data.projects.map((p) => ({ value: p.id, label: p.title }))
						]}
					/>
				</Field>
			</div>
			{#if form && 'importError' in form}
				<p class="text-sm text-destructive" role="alert">{form.importError}</p>
			{:else if form && 'imported' in form}
				<p class="text-sm text-success" role="status">
					Imported {form.imported}
					{form.imported === 1 ? 'item' : 'items'}.
				</p>
			{/if}
			<div><SubmitButton><Upload /> Import</SubmitButton></div>
		</Form>
	</section>
</div>
