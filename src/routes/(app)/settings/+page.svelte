<script lang="ts">
	import Choice from '#lib/components/app/Choice.svelte';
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
	import Eye from '@lucide/svelte/icons/eye';
	import Send from '@lucide/svelte/icons/send';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { page } from '$app/state';
	import { loadNotify, notify, setNotify } from '#lib/components/app/notify.svelte.js';
	import { onMount } from 'svelte';
	import ComboField from '#lib/components/app/ComboField.svelte';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import SettingRow from '#lib/components/app/SettingRow.svelte';
	import SettingsShell from '#lib/components/app/SettingsShell.svelte';
	import SettingsSection from '#lib/components/app/SettingsSection.svelte';
	import { AI_PROVIDERS, providerInfo, type AiProviderName } from '#lib/ai/providers.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// one topic at a time, picked in the menu on the left
	const topic = $derived(page.url.searchParams.get('section'));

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

	// the form for a key opens when it's asked for, or by a link that says so
	// svelte-ignore state_referenced_locally
	let changing = $state(page.url.searchParams.has('key') && !data.ai);

	// reminders: Save shows once something changed
	let emailDigest = $derived(data.reminders.emailDigest);
	let digestHour = $derived(String(data.reminders.digestHour));
	let weekEmail = $derived(data.reminders.weekEmail);
	let weekDay = $derived(String(data.reminders.weekDay));
	const weekdays = [
		'Sunday',
		'Monday',
		'Tuesday',
		'Wednesday',
		'Thursday',
		'Friday',
		'Saturday'
	].map((label, i) => ({ value: String(i), label }));
	const remindersChanged = $derived(
		emailDigest !== data.reminders.emailDigest ||
			digestHour !== String(data.reminders.digestHour) ||
			weekEmail !== data.reminders.weekEmail ||
			weekDay !== String(data.reminders.weekDay)
	);

	let files = $state<FileList>();
	let dropping = $state(false);
	const fileNames = $derived([...(files ?? [])].map((f) => f.name));
</script>

{#if topic === 'reminders'}
	<SettingsShell
		topic="Reminders"
		description="A morning note with what's on today, what slipped and decisions to look at again. Nothing on empty days."
	>
		<Form action="?section=reminders&/saveReminders" success="Reminders saved" class="grid gap-9">
			<SettingsSection title="Daily digest">
				<SettingRow label="Email me a daily digest" for="email-digest">
					{#snippet hint()}
						{#if data.emailReady}
							To {data.user.email}
						{:else}
							Email isn't set up on this server yet, so nothing is sent.
						{/if}
					{/snippet}
					<Switch id="email-digest" name="emailDigest" bind:checked={emailDigest} />
				</SettingRow>
				<SettingRow label="Time" hint="Your time zone: {data.reminders.timeZone}">
					<Picker
						name="digestHour"
						label="Hour of the reminder"
						class="w-36"
						bind:value={digestHour}
						options={hours}
					/>
				</SettingRow>
				<SettingRow label="Today's digest" hint="What it would say right now.">
					<div class="flex flex-wrap gap-2">
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a file, resolved -->
						<Button variant="outline" href={resolve('/(app)/settings/digest')} target="_blank">
							<Eye /> Preview
						</Button>
						{#if data.emailReady}
							<Button variant="ghost" type="submit" formaction="?section=reminders&/sendDigest">
								<Send /> Send it to me now
							</Button>
						{/if}
					</div>
				</SettingRow>
			</SettingsSection>
			<SettingsSection title="Look back at the week">
				<SettingRow
					label="Email me a look back"
					for="week-email"
					hint="What you got done, how far your roads went, what you found out. At the same hour."
				>
					<Switch id="week-email" name="weekEmail" bind:checked={weekEmail} />
				</SettingRow>
				<SettingRow label="Day" hint="It covers the seven days before.">
					<Picker
						name="weekDay"
						label="Day of the look back"
						class="w-36"
						bind:value={weekDay}
						options={weekdays}
					/>
				</SettingRow>
				<SettingRow label="This week" hint="It’s a page too, any time.">
					<Button variant="outline" href={resolve('/(app)/today/week')}>Look back</Button>
				</SettingRow>
			</SettingsSection>
			{#if form && 'remindersError' in form}
				<p class="text-sm text-destructive" role="alert">{form.remindersError}</p>
			{:else if form && 'digestSent' in form}
				<p class="text-sm text-success" role="status">Sent. Check your inbox.</p>
			{/if}
			{#if remindersChanged}
				<div><SubmitButton>Save changes</SubmitButton></div>
			{/if}
		</Form>

		<SettingsSection title="In this browser">
			<SettingRow label="Browser nudge" for="browser-nudge">
				{#snippet hint()}
					{#if notify.permission === 'unsupported'}
						This browser can't show notifications.
					{:else if notify.permission === 'denied'}
						Notifications are blocked for this site in your browser settings.
					{:else}
						While Sketchroad is open in a tab, a notification at the same hour if anything is due.
					{/if}
				{/snippet}
				<Switch
					id="browser-nudge"
					disabled={notify.permission === 'unsupported' || notify.permission === 'denied'}
					bind:checked={() => notify.enabled, (on) => void setNotify(on)}
				/>
			</SettingRow>
		</SettingsSection>
	</SettingsShell>
{:else if topic === 'data'}
	<SettingsShell
		topic="Your data"
		description="Everything you write is yours: take it with you, or bring in notes from other apps."
	>
		<SettingsSection title="Download everything">
			<!-- eslint-disable svelte/no-navigation-without-resolve -- file downloads, resolved -->
			<SettingRow label="Markdown" hint="Plain text files to read anywhere.">
				<Button variant="outline" href="{resolve('/(app)/settings/export')}?format=md" download>
					<FileText /> Download
				</Button>
			</SettingRow>
			<SettingRow label="JSON" hint="Every detail, for other programs.">
				<Button variant="outline" href="{resolve('/(app)/settings/export')}?format=json" download>
					<FileJson /> Download
				</Button>
			</SettingRow>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</SettingsSection>

		<SettingsSection title="Import notes">
			<Form
				action="?section=data&/importNotes"
				enctype="multipart/form-data"
				reset
				class="grid gap-6"
			>
				<label
					class={cn(
						'relative flex min-h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center text-sm transition-colors hover:border-primary/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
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

		<SettingsSection
			title="For programmers"
			description="Read and add notes from your own programs, or hear when something changes."
		>
			<div>
				<Button variant="outline" href={resolve('/(app)/developers')}>API & webhooks</Button>
			</div>
		</SettingsSection>
	</SettingsShell>
{:else}
	<SettingsShell topic="AI">
		<SettingsSection
			title="ChatGPT and Claude"
			description="Say “save this to Sketchroad” in a chat there, and it’s here. Free, no key needed."
		>
			<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
				<Button
					variant={data.connected.length ? 'outline' : 'default'}
					href={resolve('/(app)/connections')}
				>
					{data.connected.length ? 'See connections' : 'Connect'}
				</Button>
				{#if data.connected.length}
					<p class="text-sm text-muted-foreground">{data.connected.join(', ')} connected</p>
				{/if}
			</div>
		</SettingsSection>
		<SettingsSection
			title="AI inside Sketchroad"
			description="Tidies up what you write, suggests steps and sorts pasted chats. It needs an API key of your own. Nothing is saved until you say so."
		>
			{#if !data.encryptionReady}
				<p class="flex items-start gap-2 text-sm text-destructive">
					<TriangleAlert class="mt-0.5 size-4 shrink-0" />
					AI keys can't be stored until the server has an ENCRYPTION_KEY set.
				</p>
			{:else}
				{#if data.ai}
					<SettingRow
						label="{providerInfo[data.ai.provider].label} is on"
						hint="{data.ai.model} · key ending {data.ai.keyLast4}"
					>
						<div class="flex items-center gap-2">
							{#if !changing}
								<Button variant="outline" onclick={() => (changing = true)}>Change</Button>
							{/if}
							<ConfirmAction
								action="?section=ai&/removeAi"
								label="Remove key"
								question="Remove your AI key?"
								description="The key is deleted and the AI buttons disappear. You can add a key again any time."
								confirmLabel="Remove"
								success="Key removed"
							/>
						</div>
					</SettingRow>
				{:else if !changing}
					<div><Button variant="outline" onclick={() => (changing = true)}>Add a key</Button></div>
				{/if}
				{#if changing}
					<form
						method="POST"
						action="?section=ai&/saveAi"
						class="grid gap-7"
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
									<Choice
										name="provider"
										value={p}
										checked={provider === p}
										onchoose={() => changeProvider(p)}
										mark
										class="h-11 text-sm font-medium"
									>
										{providerInfo[p].label}
									</Choice>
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
								formaction="?section=ai&/testAi"
								disabled={pending !== null}
							>
								{#if pending === 'test'}<LoaderCircle class="animate-spin" />{/if} Check key
							</Button>
							<Button variant="ghost" onclick={() => (changing = false)}>Cancel</Button>
						</div>
					</form>
				{/if}
			{/if}
		</SettingsSection>
	</SettingsShell>
{/if}
