<script lang="ts">
	// Beside a published roadmap: how far you are, and making it yours.
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';

	type Props = {
		done: number;
		total: number;
		slug: string;
		signedIn: boolean;
		/** the reader's own copy */
		copy?: string | null;
		/** the project it was made of, if it's the reader's own page */
		project?: string | null;
	};
	let { done, total, slug, signedIn, copy = null, project = null }: Props = $props();
	const add = $derived(`${resolve('/(app)/roadmap/add')}?from=${slug}`);
	const login = $derived(`${resolve('/(auth)/login')}?next=${encodeURIComponent(add)}`);
</script>

<div class="rounded-2xl border bg-card p-6">
	<p class="font-hand text-2xl leading-8">
		{done === total ? 'All done' : done ? `${done} of ${total} done` : 'Walk it yourself'}
	</p>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
	{#if copy}
		<p class="mt-1.5 text-sm leading-6 text-muted-foreground">
			You have this roadmap in Sketchroad already. Tick it off there.
		</p>
		<Button class="mt-5 w-full" href={resolve('/(app)/roadmap/[id]', { id: copy })}>
			Open my copy
		</Button>
	{:else}
		<p class="mt-1.5 text-sm leading-6 text-muted-foreground">
			{#if signedIn}
				Tick things off here, or add it to your own roadmaps: to change, and to plan with.
			{:else}
				Tick things off as you go. This browser remembers it, without an account.
			{/if}
		</p>
		<Button class="mt-5 w-full" href={signedIn ? add : login}>Add to my roadmaps</Button>
		{#if !signedIn}
			<p class="mt-3 text-sm leading-6 text-muted-foreground">
				You’ll be asked to log in. What you ticked comes along.
			</p>
		{/if}
	{/if}
	{#if project}
		<Button
			variant="outline"
			class="mt-2 w-full text-muted-foreground"
			href="{resolve('/(app)/roadmap/publish')}?project={project}"
		>
			Edit this page
		</Button>
	{/if}
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</div>
