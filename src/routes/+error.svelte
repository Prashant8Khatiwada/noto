<script lang="ts">
	import ErrorMessage from '#lib/components/app/ErrorMessage.svelte';
	import Logo from '#lib/components/app/Logo.svelte';
	import { resolve } from '$app/paths';
</script>

<main class="grid min-h-screen grid-rows-[auto_1fr] px-4">
	<a href={resolve('/')} class="flex w-fit items-center gap-2.5 py-5">
		<Logo size="md" />
		<span class="pt-0.5 font-hand text-xl leading-6 font-bold">Sketchroad</span>
	</a>
	<div class="place-self-center pb-20"><ErrorMessage /></div>
</main>
