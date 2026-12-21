<script lang="ts">
	// Shows text with any http(s) URLs as clickable links
	let { text }: { text: string } = $props();

	const URL_RE = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;
	const parts = $derived(text.split(URL_RE));
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- links to other sites, not app routes -->
{#each parts as part, i (i)}{#if i % 2 === 1}<a
			href={part}
			target="_blank"
			rel="noopener noreferrer nofollow"
			class="break-all text-primary underline-offset-2 hover:underline"
		>
			{part}
		</a>{:else}{part}{/if}{/each}
