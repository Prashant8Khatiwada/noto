<script lang="ts">
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { confirmState } from './confirm.svelte.js';

	const c = $derived(confirmState.current);
</script>

<AlertDialog.Root open={!!c} onOpenChange={(open: boolean) => !open && confirmState.answer(false)}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{c?.title}</AlertDialog.Title>
			{#if c?.description}
				<AlertDialog.Description>{c.description}</AlertDialog.Description>
			{/if}
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>{c?.cancelLabel ?? 'Cancel'}</AlertDialog.Cancel>
			<AlertDialog.Action
				variant={c?.destructive ? 'destructive' : 'default'}
				onclick={() => confirmState.answer(true)}
			>
				{c?.confirmLabel ?? 'Confirm'}
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
