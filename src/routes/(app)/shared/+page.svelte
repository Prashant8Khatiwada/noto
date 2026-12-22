<script lang="ts">
	import Users from '@lucide/svelte/icons/users';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<PageHeader title="Shared with me" description="Projects other people invited you to. Read only." />

{#if data.shared.length === 0}
	<EmptyState
		icon={Users}
		title="Nothing shared with you yet"
		description="When someone invites you to a project, it shows up here."
	/>
{:else}
	<List>
		{#each data.shared as m (m.id)}
			<li>
				<a
					href={resolve('/(app)/shared/[id]', { id: m.thread.id })}
					class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
				>
					<Users class="mt-1 size-4 shrink-0 text-muted-foreground" />
					<span class="min-w-0 flex-1">
						<span class="block text-[15px] leading-6 font-medium">{m.thread.title}</span>
						{#if m.thread.nextStep}
							<span class="mt-0.5 flex items-start gap-1.5 text-muted-foreground">
								<CornerDownRight class="mt-0.5 size-3.5 shrink-0 text-primary" />
								<span class="line-clamp-1">{m.thread.nextStep}</span>
							</span>
						{/if}
						<span class="mt-1 block text-xs text-muted-foreground">
							From {m.thread.user.name ?? 'someone'} · {m.role === 'COMMENTER'
								? 'can comment'
								: 'can view'} · active {timeAgo(m.thread.lastActivityAt)}
						</span>
					</span>
				</a>
			</li>
		{/each}
	</List>
{/if}
