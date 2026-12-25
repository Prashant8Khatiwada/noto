<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { setMode, userPrefersMode } from 'mode-watcher';
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import SettingRow from '#lib/components/app/SettingRow.svelte';
	import SettingsShell from '#lib/components/app/SettingsShell.svelte';
	import SettingsSection from '#lib/components/app/SettingsSection.svelte';
	import PasswordInput from '#lib/components/app/PasswordInput.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import { deviceName } from '#lib/device.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// the email field: changing it asks for the password
	let name = $derived(data.user.name ?? '');
	let email = $derived(data.user.email);
	const emailChanged = $derived(email.trim().toLowerCase() !== data.user.email);

	// Save shows once there's something to save
	const profileChanged = $derived(emailChanged || name.trim() !== (data.user.name ?? ''));
	// seldom needed: they open where they are
	let changing = $state(false);
	let deleting = $state(false);

	let deleteForm = $state<HTMLFormElement>();
	async function askDelete() {
		if (!deleteForm?.reportValidity()) return;
		const ok = await confirm({
			title: 'Delete your account?',
			description:
				'Every project, note, to-do, decision and file goes, for good. Download your data first if you want a copy.',
			confirmLabel: 'Delete everything',
			destructive: true
		});
		if (ok) deleteForm.requestSubmit();
	}

	const mb = (b: number) => (b / 1_000_000).toFixed(b < 10_000_000 ? 1 : 0);
	const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
	const pct = (a: number, b: number) => Math.min(100, Math.round((a / b) * 100));
	const others = $derived(data.sessions.filter((s) => !s.current).length);
</script>

<SettingsShell topic="Account">
	<SettingsSection title="Profile">
		<Form action="?/profile" success="Profile saved" class="grid gap-6">
			<div class="grid items-end gap-6 sm:grid-cols-2">
				<Field label="Name">
					<Input name="name" required maxlength={100} bind:value={name} autocomplete="name" />
				</Field>
				<Field label="Email" hint="you log in with it">
					<Input name="email" type="email" required bind:value={email} autocomplete="email" />
				</Field>
			</div>
			{#if emailChanged || (form && 'needPassword' in form)}
				<Field label="Current password" hint="to change your email">
					<PasswordInput name="currentPassword" autocomplete="current-password" required />
				</Field>
			{/if}
			{#if form && 'profileError' in form}
				<p class="text-sm text-destructive" role="alert">{form.profileError}</p>
			{/if}
			{#if profileChanged}
				<div><SubmitButton>Save changes</SubmitButton></div>
			{/if}
		</Form>
	</SettingsSection>

	<SettingsSection title="Appearance">
		<SettingRow label="Light or dark" for="look">
			<Picker
				id="look"
				label="Light or dark"
				class="w-48"
				bind:value={() => userPrefersMode.current, (v) => setMode(v)}
				options={[
					{ value: 'light', label: 'Light' },
					{ value: 'dark', label: 'Dark' },
					{ value: 'system', label: 'Same as my device' }
				]}
			/>
		</SettingRow>
	</SettingsSection>

	<SettingsSection title="Password" description="Changing it signs you out on every other device.">
		{#if !changing}
			<div>
				<Button variant="outline" onclick={() => (changing = true)}>Change password</Button>
			</div>
		{:else}
			<Form action="?/password" success="Password changed" reset class="grid gap-6">
				<Field label="Current password">
					<PasswordInput name="currentPassword" autocomplete="current-password" required />
				</Field>
				<div class="grid items-end gap-6 sm:grid-cols-2">
					<Field label="New password" hint="at least 8 characters">
						<PasswordInput name="newPassword" autocomplete="new-password" minlength={8} required />
					</Field>
					<Field label="Repeat new password">
						<PasswordInput name="confirm" autocomplete="new-password" minlength={8} required />
					</Field>
				</div>
				{#if form && 'passwordError' in form}
					<p class="text-sm text-destructive" role="alert">{form.passwordError}</p>
				{:else if form && 'passwordSaved' in form && form.signedOut}
					<p class="text-sm text-muted-foreground" role="status">
						Signed out on {form.signedOut} other {form.signedOut === 1 ? 'device' : 'devices'}.
					</p>
				{/if}
				<div class="flex gap-2">
					<SubmitButton>Change password</SubmitButton>
					<Button variant="ghost" onclick={() => (changing = false)}>Cancel</Button>
				</div>
			</Form>
		{/if}
	</SettingsSection>

	<SettingsSection title="Where you are signed in">
		<ul class="divide-y">
			{#each data.sessions as s (s.handle)}
				<li class="flex items-center gap-3 py-4 text-sm first:pt-0 last:pb-0">
					<span class="min-w-0 flex-1">
						<span class="flex items-center gap-2 font-medium">
							{deviceName(s.userAgent)}
							{#if s.current}
								<span
									class="rounded-full bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success"
								>
									This device
								</span>
							{/if}
						</span>
						<span class="block text-xs text-muted-foreground">
							Signed in {timeAgo(s.createdAt)}{#if s.lastSeenAt && !s.current}
								· last active {timeAgo(s.lastSeenAt)}{/if}
						</span>
					</span>
					{#if !s.current}
						<form method="POST" action="?/revoke" use:enhance>
							<input type="hidden" name="handle" value={s.handle} />
							<Button type="submit" variant="ghost" size="sm">Sign out</Button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
		{#if others > 0}
			<div>
				<Form action="?/revokeOthers" success="Signed out everywhere else">
					<Button type="submit" variant="outline">
						Sign out of {others} other {others === 1 ? 'device' : 'devices'}
					</Button>
				</Form>
			</div>
		{/if}
	</SettingsSection>

	<SettingsSection title="Usage">
		<dl class="grid gap-8 text-sm sm:grid-cols-2">
			<div>
				<dt class="text-muted-foreground">AI requests today</dt>
				<dd class="mt-1 font-medium tabular-nums">{data.usage.aiToday} of {data.usage.aiDaily}</dd>
				<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
					<div
						class="h-full rounded-full bg-primary"
						style:width="{pct(data.usage.aiToday, data.usage.aiDaily)}%"
					></div>
				</div>
			</div>
			<div>
				<dt class="text-muted-foreground">Files</dt>
				<dd class="mt-1 font-medium tabular-nums">
					{mb(data.usage.fileBytes)} MB of {mb(data.usage.fileLimit)} MB · {data.usage.fileCount}
					{data.usage.fileCount === 1 ? 'file' : 'files'}
				</dd>
				<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
					<div
						class="h-full rounded-full bg-primary"
						style:width="{pct(data.usage.fileBytes, data.usage.fileLimit)}%"
					></div>
				</div>
			</div>
			<div class="text-muted-foreground sm:col-span-2">
				{plural(data.usage.items, 'line')} · {plural(data.usage.projects, 'project')} · {plural(
					data.usage.decisions,
					'decision'
				)}
			</div>
		</dl>
	</SettingsSection>

	<SettingsSection
		title="Delete account"
		description="Deletes your account and everything in it. This cannot be undone."
	>
		{#if !deleting}
			<div>
				<Button variant="outline" class="text-destructive" onclick={() => (deleting = true)}>
					Delete my account…
				</Button>
			</div>
		{:else}
			<form
				bind:this={deleteForm}
				method="POST"
				action="?/deleteAccount"
				use:enhance
				class="grid gap-6"
			>
				<Field label="Your password">
					<PasswordInput name="password" autocomplete="current-password" required />
				</Field>
				{#if form && 'deleteError' in form}
					<p class="text-sm text-destructive" role="alert">{form.deleteError}</p>
				{/if}
				<div class="flex gap-2">
					<Button type="button" variant="destructive" onclick={askDelete}>
						<Trash2 /> Delete my account
					</Button>
					<Button variant="ghost" onclick={() => (deleting = false)}>Cancel</Button>
				</div>
			</form>
		{/if}
	</SettingsSection>
</SettingsShell>
