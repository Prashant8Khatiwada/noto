<script lang="ts">
	// Under a link to another site, as one quiet line: read it here, or go there.
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { canShow, read } from './reader.svelte.js';

	let { url, title }: { url: string; title: string } = $props();
	const host = $derived(URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : url);
</script>

<span class="flex min-w-0 items-center gap-4 text-[13px] leading-5" data-visit>
	<button
		type="button"
		class="flex shrink-0 items-center gap-1.5 rounded-sm py-1 font-medium text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
		onpointerenter={() => void canShow(url)}
		onclick={() => read({ kind: 'site', title, url })}
	>
		<BookOpen class="size-3.5" aria-hidden="true" /> Read here
	</button>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- another site -->
	<a
		class="flex min-w-0 items-center gap-1 rounded-sm py-1 text-muted-foreground outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
		href={url}
		target="_blank"
		rel="noopener noreferrer nofollow ugc"
		aria-label="Visit {host}"
		title="Visit {host}"
	>
		<span class="truncate">{host}</span>
		<ExternalLink class="size-3 shrink-0" aria-hidden="true" />
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</span>
