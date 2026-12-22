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
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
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
</script>

<svelte:head><title>Settings · Noto</title></svelte:head>

<PageHeader title="Settings" />

<section class="max-w-2xl rounded-xl border bg-card" aria-labelledby="ai-title">
	<div class="border-b p-5">
		<h2 id="ai-title" class="flex items-center gap-2 font-semibold">
			<Sparkles class="size-4 text-primary" /> AI assistant
			<span class="text-xs font-normal text-muted-foreground">optional</span>
		</h2>
		<p class="mt-1 text-sm text-muted-foreground">
			Use your own Anthropic, OpenAI or Gemini key to tidy up what you capture, suggest checklist
			steps, sum up where a project stands, and spot decisions in your notes. AI only suggests:
			nothing is saved until you confirm it. Everything else works without it.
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
				<NativeSelect.Root name="provider" bind:value={() => provider, changeProvider}>
					{#each AI_PROVIDERS as p (p)}
						<NativeSelect.Option value={p}>{providerInfo[p].label}</NativeSelect.Option>
					{/each}
				</NativeSelect.Root>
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
				<Input
					name="model"
					bind:value={model}
					list="ai-models"
					autocomplete="off"
					spellcheck="false"
					class="font-mono"
					placeholder={info.suggested.length
						? info.suggested[0]
						: 'Press “Check key” to list your models'}
				/>
				<datalist id="ai-models">
					{#each models as m (m)}<option value={m}></option>{/each}
				</datalist>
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
					question="Delete your saved key?"
					confirmLabel="Remove"
					success="Key removed"
				/>
			</div>
		{/if}
	{/if}
</section>
