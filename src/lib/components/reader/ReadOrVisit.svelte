<script lang="ts">
	// Under a link to another site: read it here, or go there.
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import { Button } from '#lib/components/ui/button/index.js';
	import { canShow, read } from './reader.svelte.js';

	let { url, title }: { url: string; title: string } = $props();
	const host = $derived(URL.canParse(url) ? new URL(url).hostname.replace(/^www\./, '') : url);
</script>

<span class="mt-1.5 flex flex-wrap items-center gap-1.5" data-visit>
	<Button
		variant="outline"
		size="sm"
		onpointerenter={() => void canShow(url)}
		onclick={() => read({ kind: 'site', title, url })}
	>
		<BookOpen /> Read here
	</Button>
	<Button
		variant="ghost"
		size="sm"
		class="min-w-0 text-muted-foreground"
		href={url}
		target="_blank"
		rel="noopener noreferrer nofollow ugc"
	>
		<ExternalLink /> <span class="truncate">Visit {host}</span>
	</Button>
</span>
