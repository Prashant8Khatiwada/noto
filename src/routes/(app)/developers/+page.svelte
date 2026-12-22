<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Send from '@lucide/svelte/icons/send';
	import Webhook from '@lucide/svelte/icons/webhook';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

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

<PageHeader
	title="API & webhooks"
	description="Connect Noto to your own scripts, shortcuts and other apps."
/>

<div class="grid max-w-3xl gap-8">
	<section class="rounded-xl border bg-card" aria-labelledby="tokens-title">
		<div class="border-b p-5">
			<h2 id="tokens-title" class="flex items-center gap-2 font-semibold">
				<KeyRound class="size-4 text-primary" /> Personal access tokens
			</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				A token acts as you: it can read and add to everything in your account. Up to {data.limit}
				requests a minute.
			</p>
		</div>
		<div class="grid gap-4 p-5">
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
			<ul class="divide-y border-t" aria-label="Your tokens">
				{#each data.tokens as t (t.id)}
					<li class="flex items-center gap-3 px-5 py-3 text-sm">
						<span class="min-w-0 flex-1">
							<span class="block font-medium">{t.name}</span>
							<span class="block text-xs text-muted-foreground">
								<span class="font-mono">noto_…{t.last4}</span> · made {timeAgo(t.createdAt)} ·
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
		<details class="border-t px-5 py-4 text-sm">
			<summary class="cursor-pointer font-medium">How to use the API</summary>
			<div class="mt-3 grid gap-3 text-muted-foreground">
				<p>
					Send the token as <code class="text-foreground">Authorization: Bearer noto_…</code>. The
					text uses the same syntax as the writing box: <code>[ ]</code> to-dos, <code>?</code>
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
			</div>
		</details>
	</section>

	<section class="rounded-xl border bg-card" aria-labelledby="hooks-title">
		<div class="border-b p-5">
			<h2 id="hooks-title" class="flex items-center gap-2 font-semibold">
				<Webhook class="size-4 text-primary" /> Webhooks
			</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				Noto sends a signed POST to your URL when something happens. Failed sends are retried for
				about half an hour.
			</p>
		</div>
		<div class="grid gap-4 p-5">
			{#if newSecret}
				{@render secretBox(
					'Signing secret',
					newSecret,
					"Copy it now: it won't be shown again. Check the Noto-Signature header with it."
				)}
			{/if}
			<Form action="?/addWebhook" reset class="grid gap-4">
				<Field label="URL">
					<Input
						name="url"
						type="url"
						required
						maxlength={500}
						placeholder="https://example.com/noto-hook"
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
				<div>
					<SubmitButton disabled={data.webhooks.length >= data.maxWebhooks}>
						Add webhook
					</SubmitButton>
				</div>
			</Form>
		</div>
		{#if data.webhooks.length === 0}
			<div class="border-t p-5">
				<EmptyState icon={Webhook} size="sm" title="No webhooks yet" />
			</div>
		{:else}
			<ul class="divide-y border-t" aria-label="Your webhooks">
				{#each data.webhooks as h (h.id)}
					<li class="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3 text-sm">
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
							description="Noto stops sending to {h.url}."
							confirmLabel="Delete webhook"
							success="Webhook deleted"
						>
							<input type="hidden" name="id" value={h.id} />
						</ConfirmAction>
					</li>
				{/each}
			</ul>
		{/if}
		<details class="border-t px-5 py-4 text-sm">
			<summary class="cursor-pointer font-medium">Checking the signature</summary>
			<div class="mt-3 grid gap-2 text-muted-foreground">
				<p>
					Each request has <code class="text-foreground">Noto-Signature: t=…,v1=…</code>. Compute
					HMAC-SHA256 of <code class="text-foreground">t + "." + raw body</code> with your secret;
					it must equal <code class="text-foreground">v1</code>, and <code>t</code> should be recent
					(within 5 minutes). The body is
					<code class="text-foreground">&#123; event, at, data &#125;</code>.
				</p>
			</div>
		</details>
	</section>
</div>
