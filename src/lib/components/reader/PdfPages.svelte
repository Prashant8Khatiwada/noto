<script lang="ts">
	// The pages of a PDF, one under the other. Only those near the screen are drawn. Words can be
	// chosen, and links open in the reader like those of a text.
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import type { PDFDocumentProxy } from 'pdfjs-dist';
	import { drawPage, layWords, linksOn, openPdf, type PageLink } from '#lib/pdf.js';

	let { url }: { url: string } = $props();
	let pdf = $state.raw<PDFDocumentProxy | null>(null);
	let failed = $state(false);
	/** of the first page, in its own points: the others are taken to be like it until they're drawn */
	let size = $state.raw({ width: 595, height: 842 });
	let width = $state(0);
	$effect(() => {
		let gone = false;
		let close = () => {};
		pdf = null;
		failed = false;
		openPdf(url)
			.then(async (task) => {
				close = () => void task.destroy();
				if (gone) return close();
				const got = await task.promise;
				const view = (await got.getPage(1)).getViewport({ scale: 1 });
				if (gone) return;
				size = { width: view.width, height: view.height };
				pdf = got;
			})
			.catch(() => (failed = !gone));
		return () => {
			gone = true;
			close();
		};
	});

	let near = $state<Record<number, boolean>>({});
	let links = $state<Record<number, PageLink[]>>({});
	let sizes = $state<Record<number, { width: number; height: number }>>({});
	const sizeOf = (n: number) => sizes[n] ?? size;

	const watch = (n: number) => (el: HTMLElement) => {
		const seen = new IntersectionObserver((all) => (near[n] = all.some((a) => a.isIntersecting)), {
			root: el.closest('[data-reading]'),
			rootMargin: '100% 0px'
		});
		seen.observe(el);
		return () => seen.disconnect();
	};
	const draw = (from: PDFDocumentProxy, n: number, wide: number) => (el: HTMLElement) => {
		let gone = false;
		let stop = () => {};
		void (async () => {
			const page = await from.getPage(n);
			const view = page.getViewport({ scale: 1 });
			if (gone) return;
			sizes[n] = { width: view.width, height: view.height };
			const canvas = el.querySelector('canvas')!;
			const drawing = drawPage(page, canvas, wide);
			stop = drawing.stop;
			await drawing.done;
			links[n] = await linksOn(page);
			const words = el.querySelector<HTMLElement>('.pdf-words')!;
			words.replaceChildren();
			if (!gone) await layWords(page, words);
		})().catch(() => {
			// stopped halfway: it's drawn when it's near again
		});
		return () => {
			gone = true;
			stop();
		};
	};
</script>

{#if failed}
	<p class="py-20 text-center text-[15px] leading-7 text-muted-foreground" role="alert">
		This PDF can’t be shown here. Try it in a new tab.
	</p>
{:else if !pdf}
	<div class="grid h-full place-items-center" role="status" aria-label="Opening">
		<LoaderCircle class="size-6 animate-spin text-muted-foreground" />
	</div>
{:else}
	{@const all = pdf}
	<div class="mx-auto grid max-w-4xl gap-4" bind:clientWidth={width}>
		{#each { length: all.numPages }, i (i)}
			{@const n = i + 1}
			{@const own = sizeOf(n)}
			<section
				aria-label="Page {n} of {all.numPages}"
				class="relative overflow-hidden rounded-sm bg-white shadow-sm"
				style:aspect-ratio="{own.width} / {own.height}"
				style:--total-scale-factor={width / own.width}
				{@attach watch(n)}
			>
				{#if near[n] && width}
					<div class="absolute inset-0" {@attach draw(all, n, width)}>
						<canvas class="size-full"></canvas>
						<div class="pdf-words"></div>
						{#each links[n] ?? [] as l, k (k)}
							<!-- eslint-disable svelte/no-navigation-without-resolve -- another site -->
							<a
								href={l.url}
								target="_blank"
								rel="noopener noreferrer nofollow"
								aria-label={l.url}
								title={l.url}
								class="absolute z-10 rounded-xs hover:bg-[#1f66e5]/15"
								style:left="{l.left}%"
								style:top="{l.top}%"
								style:width="{l.width}%"
								style:height="{l.height}%"
							></a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{/each}
					</div>
				{/if}
			</section>
		{/each}
	</div>
{/if}
