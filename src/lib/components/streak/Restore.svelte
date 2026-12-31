<script lang="ts">
	// A streak that broke, with the button that brings it back.
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { postRoad } from '#lib/components/roadmap/post.js';
	import { toNextRestore, type Standing } from '#lib/streak.js';

	let { standing }: { standing: Standing } = $props();
	let busy = $state(false);
	async function restore() {
		busy = true;
		await postRoad(resolve('/(app)/journal'), 'restore', {}, 'Your streak is back');
		busy = false;
	}
</script>

<div class="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
	<p class="text-muted-foreground">
		Your streak of {standing.lost} days broke.
		{#if !standing.restores}
			{toNextRestore(standing.points)} more points bring a restore.
		{/if}
	</p>
	{#if standing.restores}
		<Button size="sm" variant="outline" disabled={busy} onclick={restore}>
			Restore it
			<span class="text-muted-foreground">{standing.restores} left</span>
		</Button>
	{/if}
</div>
