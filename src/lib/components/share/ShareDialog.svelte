<script lang="ts">
	// The owner's sharing controls: a read-only link, and people invited by email.
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Link from '@lucide/svelte/icons/link';
	import X from '@lucide/svelte/icons/x';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import Form from '#lib/components/app/Form.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';

	type Member = {
		id: string;
		role: 'VIEWER' | 'COMMENTER';
		user: { name: string | null; email: string };
	};
	type Props = {
		open: boolean;
		link: { token: string } | null;
		members: Member[];
		error?: string;
	};
	let { open = $bindable(), link, members, error }: Props = $props();

	const roles = [
		{ value: 'VIEWER', label: 'Can view' },
		{ value: 'COMMENTER', label: 'Can comment' }
	];
	const url = $derived(link ? `${page.url.origin}/s/${link.token}` : '');
	let copied = $state(false);
	async function copy() {
		await navigator.clipboard.writeText(url);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
	let roleForms: Record<string, HTMLFormElement | undefined> = $state({});
</script>

<Dialog.Root bind:open>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>Share project</Dialog.Title>
			<Dialog.Description>
				People you share with can read everything here. Only you can change it.
			</Dialog.Description>
		</Dialog.Header>

		<section class="grid gap-3" aria-labelledby="share-link-title">
			<div class="flex items-center gap-2">
				<Link class="size-4 text-muted-foreground" />
				<h3 id="share-link-title" class="flex-1 text-sm font-medium">Anyone with the link</h3>
				<Form
					action={link ? '?/shareOff' : '?/shareOn'}
					success={link ? 'Link turned off' : undefined}
				>
					<Button type="submit" size="sm" variant={link ? 'ghost' : 'outline'}>
						{link ? 'Turn off' : 'Create link'}
					</Button>
				</Form>
			</div>
			{#if link}
				<div class="flex gap-2">
					<Input
						readonly
						value={url}
						aria-label="Share link"
						class="font-mono text-xs"
						onfocus={(e: FocusEvent) => (e.currentTarget as HTMLInputElement).select()}
					/>
					<Button variant="outline" onclick={copy}>
						{#if copied}<Check /> Copied{:else}<Copy /> Copy{/if}
					</Button>
				</div>
				<p class="text-xs text-muted-foreground">
					Read only and not listed anywhere. Turning it off stops the link for good.
				</p>
			{/if}
		</section>

		<section class="grid gap-3 border-t pt-5" aria-labelledby="share-people-title">
			<h3 id="share-people-title" class="text-sm font-medium">People</h3>
			<Form action="?/invite" reset class="flex flex-col gap-2 sm:flex-row">
				<Input
					name="email"
					type="email"
					required
					placeholder="Their Sketchroad email"
					aria-label="Email to invite"
					class="flex-1"
				/>
				<Picker name="role" value="VIEWER" options={roles} label="Role" class="sm:w-40" />
				<SubmitButton>Invite</SubmitButton>
			</Form>
			{#if error}<p class="text-sm text-destructive" role="alert">{error}</p>{/if}
			{#if members.length}
				<ul class="divide-y rounded-lg border">
					{#each members as m (m.id)}
						<li class="flex items-center gap-3 px-3 py-2 text-sm">
							<span
								class="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
							>
								{(m.user.name ?? m.user.email).charAt(0).toUpperCase()}
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate font-medium">{m.user.name ?? m.user.email}</span>
								<span class="block truncate text-xs text-muted-foreground">{m.user.email}</span>
							</span>
							<form bind:this={roleForms[m.id]} method="POST" action="?/setRole" use:enhance>
								<input type="hidden" name="memberId" value={m.id} />
								<Picker
									name="role"
									value={m.role}
									options={roles}
									label="Role for {m.user.name ?? m.user.email}"
									size="sm"
									class="w-36"
									onchange={() => setTimeout(() => roleForms[m.id]?.requestSubmit())}
								/>
							</form>
							<form method="POST" action="?/removeMember" use:enhance>
								<input type="hidden" name="memberId" value={m.id} />
								<Button
									type="submit"
									variant="ghost"
									size="icon-sm"
									aria-label="Remove {m.user.name ?? m.user.email}"
								>
									<X />
								</Button>
							</form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-muted-foreground">
					Invite someone with a Sketchroad account. They'll find it under Shared with me.
				</p>
			{/if}
		</section>
	</Dialog.Content>
</Dialog.Root>
