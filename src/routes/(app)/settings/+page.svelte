<script lang="ts">
	import { applyAction, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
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
	import SettingsHeader from '#lib/components/app/SettingsHeader.svelte';
	import SettingsSection from '#lib/components/app/SettingsSection.svelte';
	import { AI_PROVIDERS, providerInfo, type AiProviderName } from '#lib/ai/providers.js';
	import { cn } from '#lib/utils.js';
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

	// a saved key shows as one line; its form opens on "Change"
	let changing = $state(false);
	const showForm = $derived(!data.ai || changing);

	// reminders: Save shows once something changed
	let emailDigest = $derived(data.reminders.emailDigest);
	let digestHour = $derived(String(data.reminders.digestHour));
	const remindersChanged = $derived(
		emailDigest !== data.reminders.emailDigest || digestHour !== String(data.reminders.digestHour)
	);

	let files = $state<FileList>();
	let dropping = $state(false);
	const fileNames = $derived([...(files ?? [])].map((f) => f.name));
</script>

<SettingsHeader tab="Settings" />

<div class="max-w-5xl">
	<SettingsSection
		id="ai-title"
		title="AI assistant"
		description="Optional. Your own key tidies up what you write, suggests steps, sums up projects and sorts pasted chats. Nothing is saved until you say so."
	>
		{#if !data.encryptionReady}
			<p class="flex items-start gap-2 p-5 text-sm text-destructive">
				<TriangleAlert class="mt-0.5 size-4 shrink-0" />
				AI keys can't be stored until the server has an ENCRYPTION_KEY set.
			</p>
		{:else}
			{#if data.ai}
				<div class="flex flex-wrap items-center gap-x-3 gap-y-2 p-5 text-sm">
					<CircleCheck class="size-5 shrink-0 text-success" />
					<div class="min-w-0 flex-1 basis-56">
						<p class="font-medium">{providerInfo[data.ai.provider].label} is on</p>
						<p class="text-muted-foreground">{data.ai.model} · key ending {data.ai.keyLast4}</p>
					</div>
					{#if !changing}
						<Button variant="outline" size="sm" onclick={() => (changing = true)}>Change</Button>
					{/if}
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
			{#if showForm}
				<div class={cn(data.ai && 'border-t')}>
					<form
						method="POST"
						action="?/saveAi"
						class="grid gap-5 p-5"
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
										changing = false;
										toast.success('AI settings saved');
										await invalidateAll();
									}
								}
								// failures land in `form` and show below; redirects go to /login
								if (result.type !== 'success') await applyAction(result);
							};
						}}
					>
						<fieldset>
							<legend class="mb-1.5 text-sm font-medium">Provider</legend>
							<div class="grid gap-2 sm:grid-cols-3">
								{#each AI_PROVIDERS as p (p)}
									<label
										class={cn(
											'flex h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-sm font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
											provider === p
												? 'border-primary bg-primary/5 text-foreground'
												: 'text-muted-foreground hover:border-primary/40 hover:text-foreground'
										)}
									>
										<input
											type="radio"
											name="provider"
											value={p}
											checked={provider === p}
											onchange={() => changeProvider(p)}
											class="sr-only"
										/>
										<span
											class={cn(
												'size-4 shrink-0 rounded-full border',
												provider === p ? 'border-[5px] border-primary' : 'border-input'
											)}
										></span>
										{providerInfo[p].label}
									</label>
								{/each}
							</div>
						</fieldset>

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
								<ShieldCheck class="size-3.5" /> Stored encrypted. Only the last 4 characters are ever
								shown.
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
							<Button
								type="submit"
								variant="outline"
								formaction="?/testAi"
								disabled={pending !== null}
							>
								{#if pending === 'test'}<LoaderCircle class="animate-spin" />{/if} Check key
							</Button>
							{#if data.ai}
								<Button variant="ghost" onclick={() => (changing = false)}>Cancel</Button>
							{/if}
						</div>
					</form>
				</div>
			{/if}
		{/if}
	</SettingsSection>

	<SettingsSection
		id="reminders-title"
		title="Reminders"
		description="A morning note with what's on today, what slipped and decisions to look at again. Nothing on empty days."
	>
		<Form action="?/saveReminders" success="Reminders saved" class="border-b p-5">
			<div class="flex flex-wrap items-center gap-x-6 gap-y-3">
				<label class="flex flex-1 basis-64 items-start gap-3 text-sm">
					<Checkbox name="emailDigest" bind:checked={emailDigest} class="mt-0.5" />
					<span>
						<span class="font-medium">Email me a daily digest</span>
						<span class="block text-muted-foreground">
							{#if data.emailReady}
								To {data.user.email}
							{:else}
								Email isn't set up on this server yet, so nothing is sent.
							{/if}
						</span>
					</span>
				</label>
				<div class="flex items-center gap-2 text-sm">
					<span class="text-muted-foreground">at</span>
					<Picker
						name="digestHour"
						label="Hour of the reminder"
						class="w-32"
						bind:value={digestHour}
						options={hours}
					/>
					<span class="text-muted-foreground">{data.reminders.timeZone}</span>
				</div>
			</div>
			{#if form && 'remindersError' in form}
				<p class="mt-3 text-sm text-destructive" role="alert">{form.remindersError}</p>
			{:else if form && 'digestSent' in form}
				<p class="mt-3 text-sm text-success" role="status">Sent. Check your inbox.</p>
			{/if}
			<div class="mt-4 flex flex-wrap items-center gap-2">
				{#if remindersChanged}<SubmitButton size="sm">Save</SubmitButton>{/if}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file, resolved -->
				<Button
					variant="outline"
					size="sm"
					href={resolve('/(app)/settings/digest')}
					target="_blank"
				>
					<Eye /> Preview today's digest
				</Button>
				{#if data.emailReady}
					<Button variant="ghost" size="sm" type="submit" formaction="?/sendDigest">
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
					variant="outline"
					size="sm"
					onclick={() => setNotify(!notify.enabled)}
					aria-pressed={notify.enabled}
				>
					{#if notify.enabled}<BellOff /> Turn off{:else}<Bell /> Turn on{/if}
				</Button>
			{/if}
		</div>
	</SettingsSection>

	<SettingsSection
		id="data-title"
		title="Your data"
		description="Everything you write is yours: take it with you, or bring in notes from other apps."
	>
		<div class="flex flex-wrap items-center gap-x-6 gap-y-3 border-b p-5">
			<div class="flex-1 basis-64 text-sm">
				<h3 class="font-medium">Download everything</h3>
				<p class="text-muted-foreground">Markdown to read anywhere, JSON with every detail.</p>
			</div>
			<div class="flex gap-2">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- file downloads, resolved -->
				<Button
					variant="outline"
					size="sm"
					href="{resolve('/(app)/settings/export')}?format=md"
					download
				>
					<FileText /> Markdown
				</Button>
				<Button
					variant="outline"
					size="sm"
					href="{resolve('/(app)/settings/export')}?format=json"
					download
				>
					<FileJson /> JSON
				</Button>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
		</div>
		<Form action="?/importNotes" enctype="multipart/form-data" reset class="grid gap-4 p-5">
			<h3 class="text-sm font-medium">Import notes</h3>
			<label
				class={cn(
					'relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed px-4 py-5 text-center text-sm transition-colors hover:border-primary/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
					dropping && 'border-primary bg-primary/5'
				)}
			>
				<!-- covers the box, so files can be dropped anywhere on it -->
				<input
					type="file"
					name="files"
					multiple
					accept=".md,.markdown,.txt,text/plain,text/markdown"
					aria-label="Files to import"
					class="absolute inset-0 cursor-pointer opacity-0"
					bind:files
					ondragenter={() => (dropping = true)}
					ondragleave={() => (dropping = false)}
					ondrop={() => (dropping = false)}
				/>
				{#if fileNames.length}
					<span class="font-medium">
						{fileNames.length === 1 ? fileNames[0] : `${fileNames.length} files`}
					</span>
					{#if fileNames.length > 1}
						<span class="line-clamp-2 text-muted-foreground">{fileNames.join(', ')}</span>
					{/if}
				{:else}
					<Upload class="size-5 text-muted-foreground" />
					<span class="font-medium">Choose files or drop them here</span>
					<span class="text-muted-foreground">.md or .txt, up to 20</span>
				{/if}
			</label>
			{#if fileNames.length}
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
				<div><SubmitButton><Upload /> Import</SubmitButton></div>
			{/if}
			{#if form && 'importError' in form}
				<p class="text-sm text-destructive" role="alert">{form.importError}</p>
			{:else if form && 'imported' in form}
				<p class="text-sm text-success" role="status">
					Imported {form.imported}
					{form.imported === 1 ? 'item' : 'items'}.
				</p>
			{/if}
		</Form>
	</SettingsSection>
</div>
