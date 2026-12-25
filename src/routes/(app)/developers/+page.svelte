<script lang="ts">
	import Disclosure from '#lib/components/app/Disclosure.svelte';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Send from '@lucide/svelte/icons/send';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import Message from '#lib/components/app/Message.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SettingsShell from '#lib/components/app/SettingsShell.svelte';
	import SettingsSection from '#lib/components/app/SettingsSection.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	// the form opens where it is, when it's wanted
	let adding = $state(false);

	const newToken = $derived(form && 'token' in form ? form.token : null);
	const newSecret = $derived(form && 'secret' in form ? form.secret : null);

	let copied = $state('');
	async function copy(text: string) {
		await navigator.clipboard.writeText(text);
		copied = text;
		setTimeout(() => (copied = ''), 1500);
	}

	const eventHelp: Record<string, string> = {
		'item.created': 'A note, to-do or question is written',
		'item.closed': 'A to-do or question is done or dropped',
		'decision.created': 'A decision is recorded'
	};
	const statusTone = (s: number | null) =>
		s === null ? 'bg-muted-foreground/40' : s >= 200 && s < 300 ? 'bg-success' : 'bg-destructive';
	const curl = $derived(
		`curl ${data.origin}/api/v1/items \\\n  -H "Authorization: Bearer $NOTO_TOKEN" \\\n  -H "content-type: application/json" \\\n  -d '{"text": "[ ] Renew passport @fri"}'`
	);
</script>

{#snippet secretBox(label: string, value: string, note: string)}
	<div class="rounded-lg border border-success/30 bg-success/5 p-3" role="status">
		<p class="mb-2 text-sm font-medium">{label}</p>
		<div class="flex items-center gap-2">
			<code class="min-w-0 flex-1 truncate rounded bg-background px-2 py-1.5 font-mono text-xs">
				{value}
			</code>
			<Button size="sm" variant="outline" onclick={() => copy(value)}>
				{#if copied === value}<Check /> Copied{:else}<Copy /> Copy{/if}
			</Button>
		</div>
		<p class="mt-2 text-xs text-muted-foreground">{note}</p>
	</div>
{/snippet}

<SettingsShell topic="Your data" title="API & webhooks">
	<SettingsSection
		title="Personal access tokens"
		description="A token acts as you: it can read and add to everything in your account. Up to {data.limit} requests a minute."
	>
		<div class="grid gap-6">
			{#if newToken}
				{@render secretBox(
					`New token: ${form && 'tokenName' in form ? form.tokenName : ''}`,
					newToken,
					"Copy it now: it won't be shown again."
				)}
			{/if}
			<Form action="?/createToken" reset class="flex flex-col gap-2 sm:flex-row sm:items-end">
				<Field label="Token name" class="flex-1">
					<Input name="name" maxlength={60} required placeholder="e.g. Shortcuts on my phone" />
				</Field>
				<SubmitButton disabled={data.tokens.length >= data.maxTokens}>Create token</SubmitButton>
			</Form>
			{#if form && 'tokenError' in form}
				<p class="text-sm text-destructive" role="alert">{form.tokenError}</p>
			{/if}
		</div>
		{#if data.tokens.length}
			<ul class="divide-y border-y" aria-label="Your tokens">
				{#each data.tokens as t (t.id)}
					<li class="flex items-center gap-3 py-4 text-sm">
						<span class="min-w-0 flex-1">
							<span class="block font-medium">{t.name}</span>
							<span class="block text-xs text-muted-foreground">
								<span class="font-mono">…{t.last4}</span> · made {timeAgo(t.createdAt)} ·
								{t.lastUsedAt ? `last used ${timeAgo(t.lastUsedAt)}` : 'never used'}
							</span>
						</span>
						<ConfirmAction
							action="?/revokeToken"
							label="Revoke"
							question="Revoke “{t.name}”?"
							description="Anything using it stops working at once."
							confirmLabel="Revoke token"
							success="Token revoked"
						>
							<input type="hidden" name="id" value={t.id} />
						</ConfirmAction>
					</li>
				{/each}
			</ul>
		{/if}
		<Disclosure title="How to use the API">
			<p>
				Send the token as <code class="text-foreground">Authorization: Bearer sketchroad_…</code>.
				The text uses the same syntax as the writing box: <code>[ ]</code> to-dos, <code>?</code>
				questions, <code>#project</code>, <code>@date</code>, <code>+tag</code>.
			</p>
			<pre
				class="overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs text-foreground">{curl}</pre>
			<ul class="grid gap-1 font-mono text-xs">
				<li>
					<span class="text-foreground">GET /api/v1/items</span> ?type= &status= &project= &tag= &limit=
					&before=
				</li>
				<li>
					<span class="text-foreground">POST /api/v1/items</span>
					&#123; text, project?, day?, timeZone? &#125;
				</li>
				<li><span class="text-foreground">GET /api/v1/items/:id</span></li>
				<li>
					<span class="text-foreground">PATCH /api/v1/items/:id</span>
					&#123; status: open | done | dropped &#125;
				</li>
				<li><span class="text-foreground">GET /api/v1/projects</span></li>
				<li><span class="text-foreground">GET /api/v1/decisions</span> ?project=</li>
			</ul>
		</Disclosure>
	</SettingsSection>

	<SettingsSection
		title="Webhooks"
		description="Sketchroad sends a signed POST to your URL when something happens. Failed sends are retried for about half an hour."
	>
		<div class="grid gap-6">
			{#if newSecret}
				{@render secretBox(
					'Signing secret',
					newSecret,
					"Copy it now: it won't be shown again. Check the Sketchroad-Signature header with it."
				)}
			{/if}
			{#if !adding}
				<div>
					<Button
						variant="outline"
						disabled={data.webhooks.length >= data.maxWebhooks}
						onclick={() => (adding = true)}
					>
						New webhook
					</Button>
				</div>
			{:else}
				<Form action="?/addWebhook" reset class="grid gap-6">
					<Field label="URL">
						<Input
							name="url"
							type="url"
							required
							maxlength={500}
							placeholder="https://example.com/sketchroad-hook"
							value={form && 'hookError' in form && 'url' in form ? form.url : ''}
						/>
					</Field>
					<fieldset class="grid gap-2">
						<legend class="mb-1 text-sm font-medium">Send when</legend>
						{#each data.events as e (e)}
							<label class="flex items-start gap-2.5 text-sm">
								<Checkbox name="events" value={e} checked class="mt-0.5" />
								<span>
									<span class="font-mono text-xs">{e}</span>
									<span class="block text-muted-foreground">{eventHelp[e]}</span>
								</span>
							</label>
						{/each}
					</fieldset>
					{#if form && 'hookError' in form}
						<p class="text-sm text-destructive" role="alert">{form.hookError}</p>
					{/if}
					<div class="flex gap-2">
						<SubmitButton disabled={data.webhooks.length >= data.maxWebhooks}>
							Add webhook
						</SubmitButton>
						<Button variant="ghost" onclick={() => (adding = false)}>Cancel</Button>
					</div>
				</Form>
			{/if}
		</div>
		{#if data.webhooks.length === 0}
			{#if !adding}
				<Message size="sm" title="No webhooks yet" />
			{/if}
		{:else}
			<ul class="divide-y border-y" aria-label="Your webhooks">
				{#each data.webhooks as h (h.id)}
					<li class="flex flex-wrap items-center gap-x-3 gap-y-2 py-4 text-sm">
						<span
							class={cn('size-2 shrink-0 rounded-full', statusTone(h.lastStatus))}
							aria-hidden="true"
						></span>
						<span class="min-w-0 flex-1">
							<span class="block truncate font-mono text-xs font-medium">{h.url}</span>
							<span class="block text-xs text-muted-foreground">
								{h.events.join(', ')}
								{#if !h.active}· <span class="font-medium text-warning">paused</span>{/if}
								{#if h.lastAt}· last sent {timeAgo(h.lastAt)}{h.lastStatus
										? ` (${h.lastStatus})`
										: ' (no answer)'}{/if}
							</span>
						</span>
						<Form action="?/pingWebhook" success="Test event queued">
							<input type="hidden" name="id" value={h.id} />
							<Button type="submit" size="sm" variant="ghost"><Send /> Test</Button>
						</Form>
						<Form action="?/toggleWebhook" success={h.active ? 'Paused' : 'Resumed'}>
							<input type="hidden" name="id" value={h.id} />
							<input type="hidden" name="active" value={h.active ? '' : '1'} />
							<Button type="submit" size="sm" variant="ghost">
								{h.active ? 'Pause' : 'Resume'}
							</Button>
						</Form>
						<ConfirmAction
							action="?/deleteWebhook"
							label="Delete"
							question="Delete this webhook?"
							description="Sketchroad stops sending to {h.url}."
							confirmLabel="Delete webhook"
							success="Webhook deleted"
						>
							<input type="hidden" name="id" value={h.id} />
						</ConfirmAction>
					</li>
				{/each}
			</ul>
		{/if}
		<Disclosure title="Checking the signature">
			<p>
				Each request has <code class="text-foreground">Sketchroad-Signature: t=…,v1=…</code>.
				Compute HMAC-SHA256 of <code class="text-foreground">t + "." + raw body</code> with your
				secret; it must equal <code class="text-foreground">v1</code>, and <code>t</code> should be
				recent (within 5 minutes). The body is
				<code class="text-foreground">&#123; event, at, data &#125;</code>.
			</p>
		</Disclosure>
	</SettingsSection>
</SettingsShell>
