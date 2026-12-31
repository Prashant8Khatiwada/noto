<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path
		class="tint"
		d="M20.5 6.5v8a2 2 0 0 1-2 2H12l-4.5 4v-4h-2a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2Z"
	/>
	<path d="M12 7.5v5.75M9.5 10.9l2.5 2.4 2.5-2.4" />
</Drawn>
