<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import type { HTMLInputAttributes } from 'svelte/elements';

	let { class: cls, ...rest }: Omit<HTMLInputAttributes, 'type'> = $props();
	let visible = $state(false);
</script>

<div class="relative">
	<input type={visible ? 'text' : 'password'} class={['input pr-10', cls]} {...rest} />
	<button
		type="button"
		onclick={() => (visible = !visible)}
		aria-label={visible ? 'Hide password' : 'Show password'}
		class="absolute inset-y-0 right-0 grid w-10 place-items-center text-zinc-400 hover:text-zinc-700"
	>
		{#if visible}<EyeOff class="size-4" />{:else}<Eye class="size-4" />{/if}
	</button>
</div>
