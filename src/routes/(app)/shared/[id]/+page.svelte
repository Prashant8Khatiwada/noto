<script lang="ts">
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import Comments from '#lib/components/share/Comments.svelte';
	import ReadOnlyProject from '#lib/components/share/ReadOnlyProject.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<div class="mb-2 flex justify-end">
	<ConfirmAction
		action="?/leave"
		label="Leave project"
		question="Leave this project?"
		description="It disappears from Shared with me. The owner can invite you again."
		confirmLabel="Leave"
	/>
</div>

<ReadOnlyProject project={data.project} items={data.items} decisions={data.decisions}>
	{#snippet aside()}
		<Comments
			comments={data.comments}
			meId={data.user.id}
			canComment={data.role === 'COMMENTER'}
			error={form && 'commentError' in form ? form.commentError : undefined}
		/>
	{/snippet}
</ReadOnlyProject>
