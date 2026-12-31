<script lang="ts">
	// The themes to read in, each shown in its own colours.
	import Choice from '#lib/components/app/Choice.svelte';
	import { THEMES, themeStyle } from '#lib/reading.js';
	import { cn } from '#lib/utils.js';
	import { look, setLook } from './look.svelte.js';

	let { class: className }: { class?: string } = $props();
	const id = $props.id();
</script>

<fieldset class={cn('grid grid-cols-4 gap-2', className)}>
	<legend class="sr-only">Theme</legend>
	{#each THEMES as t (t.id)}
		<Choice
			name="theme-{id}"
			value={t.id}
			checked={look.theme === t.id}
			onchoose={() => setLook({ theme: t.id })}
			class={cn(
				'flex-col items-stretch gap-0 overflow-hidden p-0',
				t.id === 'app' && 'col-span-2',
				look.theme === t.id && 'ring-1 ring-primary'
			)}
		>
			<span
				class="grid h-14 content-center gap-1.5 bg-background px-3"
				style={themeStyle(t.id)}
				aria-hidden="true"
			>
				<span class="h-1.5 w-3/5 rounded-full bg-(--read-h1,var(--color-foreground))"></span>
				<span class="flex gap-1">
					<span class="h-1 flex-1 rounded-full bg-current opacity-45"></span>
					<span class="h-1 w-1/4 rounded-full bg-(--read-italic,var(--color-primary))"></span>
				</span>
				<span class="h-1 w-4/5 rounded-full bg-current opacity-45"></span>
			</span>
			<span class="truncate border-t bg-card px-2 py-1.5 text-center text-[13px] leading-5">
				{t.name}
			</span>
		</Choice>
	{/each}
</fieldset>
