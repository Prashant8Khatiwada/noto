<script lang="ts">
	// Comments on a project: the owner and commenters write; viewers read.
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { enhance } from '$app/forms';
	import Form from '#lib/components/app/Form.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { timeAgo } from '#lib/utils/time.js';

	type Comment = {
		id: string;
		body: string;
		createdAt: Date;
		userId: string;
		user: { name: string | null };
	};
	type Props = {
		comments: Comment[];
		meId: string;
		canComment: boolean;
		/** the owner can remove anyone's comment */
		canModerate?: boolean;
		error?: string;
	};
	let { comments, meId, canComment, canModerate = false, error }: Props = $props();
</script>

<Section title="Comments" count={comments.length}>
	<div class="rounded-xl border bg-card">
		{#if comments.length}
			<ul class="divide-y" data-reading>
				{#each comments as c (c.id)}
					<li class="group px-4 py-3 text-sm">
						<div class="flex items-center gap-2 text-xs text-muted-foreground">
							<span class="font-medium text-foreground">{c.user.name ?? 'Someone'}</span>
							<span>{timeAgo(c.createdAt)}</span>
							{#if c.userId === meId || canModerate}
								<form method="POST" action="?/deleteComment" use:enhance class="ml-auto">
									<input type="hidden" name="id" value={c.id} />
									<button
										class="rounded p-1 opacity-0 transition group-hover:opacity-100 hover:bg-muted focus-visible:opacity-100"
										aria-label="Delete comment"
									>
										<Trash2 class="size-3.5" />
									</button>
								</form>
							{/if}
						</div>
						<Markdown text={c.body} plainTags class="mt-1 leading-6" />
					</li>
				{/each}
			</ul>
		{:else}
			<p class="px-4 py-3 text-sm text-muted-foreground">No comments yet.</p>
		{/if}
		{#if canComment}
			<Form action="?/comment" reset class="grid gap-2 border-t p-3">
				<Textarea
					name="body"
					rows={2}
					maxlength={2000}
					required
					placeholder="Add a comment"
					aria-label="Comment"
				/>
				{#if error}<p class="text-sm text-destructive" role="alert">{error}</p>{/if}
				<div class="flex justify-end"><SubmitButton size="sm">Comment</SubmitButton></div>
			</Form>
		{/if}
	</div>
</Section>
