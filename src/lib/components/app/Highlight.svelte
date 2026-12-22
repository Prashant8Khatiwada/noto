<script lang="ts">
	// Marks every case-insensitive occurrence of `q` in `text`
	let { text, q }: { text: string; q: string } = $props();

	const parts = $derived.by(() => {
		const needle = q.trim().toLowerCase();
		if (!needle) return [{ text, hit: false }];
		const out: { text: string; hit: boolean }[] = [];
		const lower = text.toLowerCase();
		let at = 0;
		for (let i = lower.indexOf(needle); i !== -1; i = lower.indexOf(needle, at)) {
			if (i > at) out.push({ text: text.slice(at, i), hit: false });
			out.push({ text: text.slice(i, i + needle.length), hit: true });
			at = i + needle.length;
		}
		if (at < text.length) out.push({ text: text.slice(at), hit: false });
		return out;
	});
</script>

{#each parts as p, i (i)}{#if p.hit}<mark
			class="rounded-sm bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/30"
		>
			{p.text}
		</mark>{:else}{p.text}{/if}{/each}
