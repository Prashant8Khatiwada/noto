<script lang="ts">
	// The Reading page of the settings: every choice, beside a text that shows it at once.
	// Whoever came from the reader goes back to the line they were at.
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Picker from '#lib/components/app/Picker.svelte';
	import SettingRow from '#lib/components/app/SettingRow.svelte';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { FONTS, SPACES, textStyle, themeStyle, WIDTHS } from '#lib/reading.js';
	import { look, setLook } from './look.svelte.js';
	import { reader } from './reader.svelte.js';
	import { toast } from 'svelte-sonner';
	import { forgetPace, paceNow } from './pace.svelte.js';
	import TextSize from './TextSize.svelte';
	import Themes from './Themes.svelte';

	const pace = $derived(paceNow());
	const startOver = () => forgetPace().catch(() => toast.error('That did not work. Try again.'));
	const options = (list: readonly { value: string; label: string }[]) =>
		list.map(({ value, label }) => ({ value, label }));
	const SAMPLE = `# A walk through lists

A list keeps things **in order**. You can add to it, take from it, and look at *any part of it* whenever you like.

## Making one

Put the things between square brackets. The first one is \`squares[0]\`, *not* one.

\`\`\`python
squares = [1, 4, 9]  # three of them
print("the last:", squares[-1])
\`\`\`

### Worth knowing

- **Slicing** gives you a new list
- A list can hold *other lists*

> Read a little, try a little.`;
</script>

<svelte:head><title>Reading · Settings · Sketchroad</title></svelte:head>

<div class="mx-auto max-w-5xl pt-2 md:pt-4">
	<div class="mt-4 mb-8 flex min-h-9 items-center justify-between gap-4">
		<h1 class="text-[1.75rem] leading-9 font-semibold tracking-tight">Reading</h1>
		{#if reader.away}
			<Button
				variant="outline"
				title="Back to “{reader.away.title}”"
				onclick={() => history.back()}
				data-resume
			>
				<BookOpen /> Back to reading
			</Button>
		{/if}
	</div>
	<div class="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
		<div class="grid gap-8">
			<section aria-labelledby="reading-theme">
				<h2 id="reading-theme" class="mb-3 text-base leading-6 font-semibold">Theme</h2>
				<Themes />
			</section>
			<section aria-labelledby="reading-text" class="grid gap-5">
				<h2 id="reading-text" class="text-base leading-6 font-semibold">Text</h2>
				{#if look.theme !== 'app'}
					<SettingRow label="Coloured headings, bold and italics" for="reading-colours">
						<Switch
							id="reading-colours"
							bind:checked={() => look.colours, (v) => setLook({ colours: v })}
						/>
					</SettingRow>
				{/if}
				<SettingRow label="Size"><TextSize /></SettingRow>
				<SettingRow label="Letters">
					<Picker
						label="Letters"
						class="w-36"
						bind:value={() => look.font, (v) => setLook({ font: v })}
						options={options(FONTS)}
					/>
				</SettingRow>
				<SettingRow label="Space between lines">
					<Picker
						label="Space between lines"
						class="w-36"
						bind:value={() => look.space, (v) => setLook({ space: v })}
						options={options(SPACES)}
					/>
				</SettingRow>
				<SettingRow label="Width of the text">
					<Picker
						label="Width of the text"
						class="w-36"
						bind:value={() => look.width, (v) => setLook({ width: v })}
						options={options(WIDTHS)}
					/>
				</SettingRow>
			</section>
			<section aria-labelledby="reading-time" class="grid gap-5">
				<h2 id="reading-time" class="text-base leading-6 font-semibold">Time</h2>
				<SettingRow label="Count how long I read" for="reading-count">
					<Switch id="reading-count" bind:checked={() => look.time, (v) => setLook({ time: v })} />
				</SettingRow>
				{#if look.time}
					<SettingRow label="Show if I’m ahead or behind" for="reading-race">
						<Switch id="reading-race" bind:checked={() => look.race, (v) => setLook({ race: v })} />
					</SettingRow>
				{/if}
				<SettingRow
					label="Your pace"
					hint={pace.known
						? `About ${pace.wpm} words a minute. It changes when you finish a text.`
						: `${pace.wpm} words a minute, until you finish a text here.`}
				>
					{#if pace.known}
						<Button variant="outline" size="sm" onclick={startOver}>Start over</Button>
					{/if}
				</SettingRow>
			</section>
		</div>
		<section
			aria-label="How it looks"
			data-reading-sample
			class="overflow-hidden rounded-xl border bg-popover px-6 py-7 lg:sticky lg:top-20"
			style="{themeStyle(look.theme, look.colours)};{textStyle(look)}"
		>
			<div class="reading-text"><Markdown text={SAMPLE} doc /></div>
		</section>
	</div>
</div>
