<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { Input } from '#lib/components/ui/input/index.js';

	let { class: cls, ...rest }: Omit<HTMLInputAttributes, 'type' | 'files'> = $props();
	let visible = $state(false);
</script>

<div class="relative">
	<Input type={visible ? 'text' : 'password'} class={['pr-10', cls]} {...rest} />
	<button
		type="button"
		onclick={() => (visible = !visible)}
		aria-label={visible ? 'Hide password' : 'Show password'}
		class="absolute inset-y-0 right-0 grid w-9 place-items-center text-muted-foreground hover:text-foreground"
	>
		{#if visible}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
	</button>
</div>
