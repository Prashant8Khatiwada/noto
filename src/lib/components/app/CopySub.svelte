<script lang="ts">
	// "Copy" as a line in a "⋯" menu.
	import Copy from '@lucide/svelte/icons/copy';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import type { CopyAs } from '#lib/copy.js';
	import CopyItems from './CopyItems.svelte';

	type Props = { label?: string; get: (as: CopyAs) => string | Promise<string> };
	let { label = 'Copy', get }: Props = $props();
</script>

<DropdownMenu.Sub>
	<DropdownMenu.SubTrigger><Copy /> {label}</DropdownMenu.SubTrigger>
	<DropdownMenu.SubContent class="w-44"><CopyItems {get} /></DropdownMenu.SubContent>
</DropdownMenu.Sub>
