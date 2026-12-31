<script lang="ts">
	// A page of the journal as a picture to post: what's on it, how it looks, and for where.
	import Copy from '@lucide/svelte/icons/copy';
	import Download from '@lucide/svelte/icons/download';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { toast } from 'svelte-sonner';
	import { resolve } from '$app/paths';
	import Choice from '#lib/components/app/Choice.svelte';
	import { copyText } from '#lib/components/app/copy.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { pictureName, pictureSharer } from '#lib/components/app/share-file.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import {
		canDraw,
		LOOKS,
		sayings,
		SHAPES,
		wordsOf,
		type Article,
		type Look,
		type Shape
	} from '#lib/journal.js';
	import { cn } from '#lib/utils.js';

	type Props = { id: string; article: Article; photo: boolean; version: number };
	let { id, article, photo, version }: Props = $props();

	const all = $derived(sayings(article));
	let picked = $state('');
	const say = $derived(all.find((s) => s.id === picked) ?? all[0]);
	let shape = $state<Shape>('square');
	let look = $state<Look>('paper');
	let withPhoto = $state(true);
	const src = $derived(
		`${resolve('/(app)/journal/[id]/picture.png', { id })}?shape=${shape}&look=${look}&say=${say.id}&photo=${photo && withPhoto ? 1 : 0}&v=${version}`
	);
	const file = $derived(pictureName(article.title, 'My page'));

	let ready = $state('');
	let img = $state<HTMLImageElement>();
	$effect(() => {
		// it can be there before the page is
		if (img?.complete && img.naturalWidth) ready = src;
	});
	const sharer = pictureSharer();
	const shapes = Object.entries(SHAPES) as [Shape, (typeof SHAPES)[Shape]][];
	const looks = Object.entries(LOOKS) as [Look, string][];
	const swatch: Record<Look, string> = {
		paper: 'bg-[#f8fafc]',
		night: 'bg-[#101a2e]',
		sun: 'bg-[#ffc72c]'
	};
</script>

<Section title="Share it">
	<div class="overflow-hidden rounded-xl border bg-card">
		<div class="grid place-items-center border-b bg-muted/40 p-4" aria-busy={ready !== src}>
			<img
				bind:this={img}
				{src}
				alt="Your page as a picture: “{say.text}”"
				width={SHAPES[shape].w}
				height={SHAPES[shape].h}
				class={cn(
					'h-auto max-h-96 w-auto max-w-full rounded-md shadow-sm transition-opacity duration-300',
					ready !== src && 'opacity-40'
				)}
				onload={() => (ready = src)}
				onerror={() => toast.error('The picture could not be drawn. Try again.')}
			/>
		</div>

		<div class="grid gap-5 p-5">
			{#if !canDraw(say.text)}
				<p class="text-sm leading-6 text-muted-foreground">
					The handwriting can’t write these letters yet, so your words aren’t on the picture. Copy
					them to go under it.
				</p>
			{/if}

			<div>
				<fieldset class="grid grid-cols-4 gap-2">
					<legend class="sr-only">Shape</legend>
					{#each shapes as [key, s] (key)}
						<Choice
							name="shape"
							value={key}
							checked={shape === key}
							onchoose={() => (shape = key)}
							class="flex-col gap-1.5 px-1 py-2.5 text-[13px]"
						>
							<span class="grid h-6 place-items-center">
								<span
									class="block rounded-[3px] border-[1.5px] border-current opacity-60"
									style:width="{(s.w / Math.max(s.w, s.h)) * 22}px"
									style:height="{(s.h / Math.max(s.w, s.h)) * 22}px"
								></span>
							</span>
							{s.label}
						</Choice>
					{/each}
				</fieldset>
				<p class="mt-2 text-xs text-muted-foreground">For {SHAPES[shape].for}</p>
			</div>

			<div class="grid gap-4 text-[15px]">
				<div class="flex items-center justify-between gap-4">
					What’s on it
					<Picker
						label="What’s on it"
						class="w-40"
						value={say.id}
						options={all.map((s) => ({ value: s.id, label: s.label }))}
						onchange={(v: string) => (picked = v)}
					/>
				</div>
				<fieldset class="flex items-center justify-between gap-4">
					<legend class="float-left">Colour</legend>
					<span class="flex gap-2.5">
						{#each looks as [key, label] (key)}
							<label
								class={cn(
									'size-7 cursor-pointer rounded-full border ring-offset-2 ring-offset-card has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
									swatch[key],
									look === key && 'ring-2 ring-primary'
								)}
								title={label}
							>
								<input
									type="radio"
									name="look"
									class="sr-only"
									value={key}
									checked={look === key}
									onchange={() => (look = key)}
									aria-label={label}
								/>
							</label>
						{/each}
					</span>
				</fieldset>
				{#if photo}
					<label class="flex items-center justify-between gap-4">
						With your photo
						<Switch bind:checked={withPhoto} />
					</label>
				{/if}
			</div>

			<div class="grid gap-2">
				{#if sharer.can}
					<Button disabled={sharer.busy} onclick={() => sharer.share(src, file)}>
						<Share2 /> Share
					</Button>
				{/if}
				<Button variant={sharer.can ? 'outline' : 'default'} href={src} download={file}>
					<Download /> Save the picture
				</Button>
				<Button
					variant="outline"
					title="The whole page as text, to put under the picture"
					onclick={() => copyText(wordsOf(article), 'Copied. Paste it under your picture.')}
				>
					<Copy /> Copy the words
				</Button>
			</div>
		</div>
	</div>
</Section>
