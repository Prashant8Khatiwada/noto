<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="flex min-h-screen flex-col items-center justify-center px-4 py-12">
	<div class="mb-8 flex flex-col items-center text-center">
		<span
			class="grid size-10 place-items-center rounded-xl bg-brand-600 text-lg font-bold text-white shadow-sm"
		>
			N
		</span>
		<p class="mt-3 text-lg font-semibold tracking-tight">Noto</p>
		<p class="text-sm text-zinc-500">Remember where you left off.</p>
	</div>
	<div class="card w-full max-w-sm p-6">{@render children()}</div>
</div>
