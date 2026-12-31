<script lang="ts">
	import Minus from '@lucide/svelte/icons/minus';
	import Plus from '@lucide/svelte/icons/plus';
	import { Button } from '#lib/components/ui/button/index.js';
	import { SIZES } from '#lib/reading.js';
	import { look, setLook } from './look.svelte.js';

	const at = $derived(SIZES.indexOf(look.size));
</script>

<div class="flex items-center gap-1" role="group" aria-label="Text size">
	<Button
		variant="outline"
		size="icon-sm"
		aria-label="Smaller text"
		disabled={at <= 0}
		onclick={() => setLook({ size: SIZES[at - 1] })}
	>
		<Minus />
	</Button>
	<span class="w-10 text-center text-sm tabular-nums" aria-live="polite">{look.size}</span>
	<Button
		variant="outline"
		size="icon-sm"
		aria-label="Larger text"
		disabled={at >= SIZES.length - 1}
		onclick={() => setLook({ size: SIZES[at + 1] })}
	>
		<Plus />
	</Button>
</div>
