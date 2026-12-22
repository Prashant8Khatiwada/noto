<script lang="ts">
	import Gauge from '@lucide/svelte/icons/gauge';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Code from '@lucide/svelte/icons/code';
	import { resolve } from '$app/paths';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import LaptopMinimal from '@lucide/svelte/icons/laptop-minimal';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import UserRound from '@lucide/svelte/icons/user-round';
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import PasswordInput from '#lib/components/app/PasswordInput.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import { deviceName } from '#lib/device.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// the email field: changing it asks for the password
	let email = $derived(data.user.email);
	const emailChanged = $derived(email.trim().toLowerCase() !== data.user.email);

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

{#snippet card(id: string, title: string, Icon: typeof Gauge, description?: string)}
	<div class="border-b p-5">
		<h2 {id} class="flex items-center gap-2 font-semibold">
			<Icon class="size-4 text-primary" />
			{title}
		</h2>
		{#if description}<p class="mt-1 text-sm text-muted-foreground">{description}</p>{/if}
	</div>
{/snippet}

<PageHeader title="Account" />

<div class="grid max-w-3xl gap-8">
	<section class="rounded-xl border bg-card" aria-labelledby="profile-title">
		{@render card('profile-title', 'Profile', UserRound)}
		<Form action="?/profile" success="Profile saved" class="grid gap-4 p-5">
			<div class="grid gap-4 sm:grid-cols-2">
				<Field label="Name">
					<Input
						name="name"
						required
						maxlength={100}
						value={data.user.name ?? ''}
						autocomplete="name"
					/>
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
			<div><SubmitButton>Save</SubmitButton></div>
		</Form>
	</section>

	<section class="rounded-xl border bg-card" aria-labelledby="password-title">
		{@render card(
			'password-title',
			'Password',
			KeyRound,
			'Changing it signs you out on every other device.'
		)}
		<Form action="?/password" success="Password changed" reset class="grid gap-4 p-5">
			<Field label="Current password">
				<PasswordInput name="currentPassword" autocomplete="current-password" required />
			</Field>
			<div class="grid gap-4 sm:grid-cols-2">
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
			<div><SubmitButton>Change password</SubmitButton></div>
		</Form>
	</section>

	<section class="rounded-xl border bg-card" aria-labelledby="sessions-title">
		{@render card('sessions-title', 'Where you are signed in', LaptopMinimal)}
		<ul class="divide-y">
			{#each data.sessions as s (s.handle)}
				<li class="flex items-center gap-3 px-5 py-3 text-sm">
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
			<div class="border-t p-5">
				<Form action="?/revokeOthers" success="Signed out everywhere else">
					<Button type="submit" variant="outline">
						Sign out of {others} other {others === 1 ? 'device' : 'devices'}
					</Button>
				</Form>
			</div>
		{/if}
	</section>

	<a
		href={resolve('/(app)/developers')}
		class="flex items-center gap-3 rounded-xl border bg-card p-5 transition-colors hover:border-primary/40"
	>
		<Code class="size-4 text-primary" />
		<span class="flex-1">
			<span class="block font-semibold">API & webhooks</span>
			<span class="block text-sm text-muted-foreground">
				Tokens for your own scripts, and webhooks for other apps.
			</span>
		</span>
		<ChevronRight class="size-4 text-muted-foreground" />
	</a>

	<section class="rounded-xl border bg-card" aria-labelledby="usage-title">
		{@render card('usage-title', 'Usage', Gauge)}
		<dl class="grid gap-5 p-5 text-sm sm:grid-cols-2">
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
				)}} decisions
			</div>
		</dl>
	</section>

	<section class="rounded-xl border border-destructive/30 bg-card" aria-labelledby="delete-title">
		{@render card(
			'delete-title',
			'Delete account',
			Trash2,
			'Deletes your account and everything in it. This cannot be undone.'
		)}
		<form
			bind:this={deleteForm}
			method="POST"
			action="?/deleteAccount"
			use:enhance
			class="grid gap-4 p-5"
		>
			<Field label="Your password">
				<PasswordInput name="password" autocomplete="current-password" required />
			</Field>
			{#if form && 'deleteError' in form}
				<p class="text-sm text-destructive" role="alert">{form.deleteError}</p>
			{/if}
			<div>
				<Button type="button" variant="destructive" onclick={askDelete}>
					<Trash2 /> Delete my account
				</Button>
			</div>
		</form>
	</section>
</div>
