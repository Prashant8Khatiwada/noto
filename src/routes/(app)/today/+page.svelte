<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="mx-auto mt-16 flex max-w-2xl flex-col gap-6 px-4">
	<header class="flex items-center justify-between border-b pb-4">
		<div>
			<h1 class="text-2xl font-semibold">{data.user.name}</h1>
			<p class="text-sm text-neutral-600">{data.user.email}</p>
		</div>

		<form method="POST" action={resolve('/logout')}>
			<button class="rounded border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-50">
				Log out
			</button>
		</form>
	</header>

	<section class="rounded border border-dashed border-neutral-300 p-6 text-sm text-neutral-500">
		Nothing here yet — ready for your threads, entries, and open loops.
	</section>
</main>
