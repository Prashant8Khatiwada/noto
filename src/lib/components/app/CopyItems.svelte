<script lang="ts">
	// The two ways to copy something, in any menu.
	import Braces from '@lucide/svelte/icons/braces';
	import FileText from '@lucide/svelte/icons/file-text';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { COPY_AS, type CopyAs } from '#lib/copy.js';
	import { copyText } from './copy.js';

	let { get }: { get: (as: CopyAs) => string | Promise<string> } = $props();
</script>

{#each COPY_AS as f (f.id)}
	<DropdownMenu.Item onSelect={() => copyText(get(f.id), `Copied as ${f.label}`)}>
		{#if f.id === 'json'}<Braces />{:else}<FileText />{/if} As {f.label}
	</DropdownMenu.Item>
{/each}
