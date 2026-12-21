<script lang="ts">
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { concepts } from './concepts.js';

	let { open = $bindable(false) }: { open?: boolean } = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>How Noto works</Dialog.Title>
			<Dialog.Description>
				Noto remembers what you are working on, so you never lose your place. Everything is built
				from four things:
			</Dialog.Description>
		</Dialog.Header>
		<ul class="grid gap-3">
			{#each concepts as c (c.label)}
				<li class="flex gap-3 rounded-lg border p-3">
					<span class="grid size-9 shrink-0 place-items-center rounded-lg {c.tone}">
						<c.icon class="size-4.5" />
					</span>
					<div class="min-w-0 text-sm">
						<p class="font-medium">{c.label}</p>
						<p class="text-muted-foreground">{c.hint}</p>
						<p class="mt-1 text-xs text-muted-foreground/80 italic">{c.example}</p>
					</div>
				</li>
			{/each}
		</ul>
		<p class="text-sm text-muted-foreground">
			Start each day on <strong class="text-foreground">Today</strong>: it shows what is due and the
			next step for each project.
		</p>
	</Dialog.Content>
</Dialog.Root>
