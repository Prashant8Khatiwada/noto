<script lang="ts">
	// What Sketchroad is, told as a road: the first one can be drawn right here, and the page
	// itself runs down along another.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CircleHelp from '@lucide/svelte/icons/circle-help';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Reached from '#lib/components/home/Reached.svelte';
	import TryRoad from '#lib/components/home/TryRoad.svelte';
	import PersonMark from '#lib/components/roadmap/PersonMark.svelte';
	import RoadLine from '#lib/components/roadmap/RoadLine.svelte';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import SpineEnd from '#lib/components/share/SpineEnd.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { NAME } from '#lib/brand.js';
	import { jsonLd } from '#lib/seo.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const about =
		'Draw a roadmap for anything, stop by stop, or paste the plan an AI gave you. Sketchroad remembers how far you got, what comes next, and why you chose it.';
	const short =
		'Draw a roadmap for anything you want to learn, make or do. See the next step, and pick up where you left off. Free to use.';
	const line = (icons: string[], done = 0) =>
		icons.map((icon, place) => ({
			id: String(place),
			body: '',
			day: null,
			done: place < done,
			steps: [],
			place,
			closed: place < done ? place : null,
			icon
		}));
	const next = [
		['Run 10 km', 'Run a half marathon'],
		['Ask three salons what they use today', 'A booking app for salons'],
		['Chapter 4, and explain it to someone', 'Learn system design']
	];
	const walkers = [
		{ name: 'Maya', at: 4, me: false },
		{ name: 'You', at: 2, me: true }
	];
	const answers = [
		[
			'What does it cost?',
			'An account is free. If you connect your own AI, you pay that company for what you use; Sketchroad adds nothing.'
		],
		[
			'Do I need an AI for it?',
			'No. Everything here works without one. With your own key from Anthropic, OpenAI or Google, Sketchroad can also sort a pasted chat, answer from your notes, or suggest a small step when you’re stuck.'
		],
		[
			'Who can read what I write?',
			'Your projects aren’t shown to anyone unless you share, publish or invite. You can take that back at any time.'
		],
		[
			'Can I leave again?',
			'Yes. Download everything as Markdown or JSON in Settings, and delete your account there too.'
		]
	];
	const start = resolve('/(auth)/register');

	const home = $derived(`${page.url.origin}/`);
	const facts = $derived(
		jsonLd({
			'@graph': [
				{ '@type': 'WebSite', '@id': `${home}#site`, name: NAME, url: home, description: short },
				{
					'@type': 'Organization',
					'@id': `${home}#us`,
					name: NAME,
					url: home,
					logo: `${home}icon-512.png`
				},
				{
					'@type': 'WebApplication',
					name: NAME,
					url: home,
					description: short,
					applicationCategory: 'ProductivityApplication',
					operatingSystem: 'Any',
					publisher: { '@id': `${home}#us` },
					offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
				}
			]
		})
	);
</script>

<svelte:head>
	<title>Sketchroad: draw a roadmap for anything</title>
	<meta name="description" content={short} />
	<link rel="canonical" href="{page.url.origin}/" />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="Sketchroad" />
	<meta property="og:title" content="Every plan is a road. Draw yours." />
	<meta property="og:description" content={short} />
	<meta property="og:url" content="{page.url.origin}/" />
	<meta property="og:image" content="{page.url.origin}/social.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="A road drawn by hand, with stops, to a flag" />
	<meta name="twitter:card" content="summary_large_image" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- escaped in jsonLd -->
	{@html facts}
</svelte:head>

<PublicHeader signedIn={false} />
<main class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">
	<section class="pt-14 pb-20 sm:pt-20" aria-label="Draw a road">
		<h1
			class="max-w-3xl text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl"
		>
			Every plan is a road. Draw yours.
		</h1>
		<p class="mt-5 max-w-2xl text-lg leading-8 text-pretty text-muted-foreground">{about}</p>
		<div class="mt-10"><TryRoad today={data.today} /></div>
	</section>

	<ol class="border-t pt-16 sm:pt-20">
		<Reached number={1} title="Bring the plan you already have">
			{#snippet text()}
				<p>
					A list from ChatGPT, a course outline, the chapters of a book. Paste it, and its lines
					become stops.
				</p>
				<p>Every stop is a page: words, pictures, links, questions, and steps to tick off.</p>
			{/snippet}
			{#snippet picture()}
				<div class="rounded-2xl border bg-card p-6">
					<pre
						class="font-sans text-[15px] leading-7 whitespace-pre-wrap text-muted-foreground">Month 1: The basics
Month 2: Build something small
Month 3: Show it to people
Month 4: Find the first job</pre>
					<div class="mt-4 border-t pt-4">
						<RoadLine stops={line(['book', 'build', 'talk', 'work'])} plan />
					</div>
				</div>
			{/snippet}
		</Reached>

		<Reached number={2} title="See the next step, not all of them">
			{#snippet text()}
				<p>
					Today shows what comes next on each of your roads. Tick it off, and the pencil line is
					gone over in ink.
				</p>
			{/snippet}
			{#snippet picture()}
				<ul class="divide-y rounded-2xl border bg-card">
					{#each next as [step, road] (road)}
						<li class="flex items-start gap-3.5 px-6 py-4">
							<span class="mt-1 size-4.5 shrink-0 rounded-full border-2 border-primary/60"></span>
							<span class="min-w-0">
								<span class="block leading-7">{step}</span>
								<span class="block text-sm text-muted-foreground">{road}</span>
							</span>
						</li>
					{/each}
				</ul>
			{/snippet}
		</Reached>

		<Reached number={3} title="Come back after three weeks and know where you were">
			{#snippet text()}
				<p>
					Life gets in the way of every plan. Sketchroad keeps what you’d have forgotten: the
					question that was still open, and what you decided, with the reason.
				</p>
			{/snippet}
			{#snippet picture()}
				<div class="grid gap-5 rounded-2xl border bg-card p-6">
					<div class="flex gap-3.5">
						<CircleHelp class="mt-1 size-4.5 shrink-0 text-warning" />
						<div>
							<p class="leading-7">Does the landlord allow a cat?</p>
							<p class="text-sm text-muted-foreground">Still to find out</p>
						</div>
					</div>
					<div class="flex gap-3.5 border-t pt-5">
						<DecisionIcon class="mt-1 size-4.5 shrink-0 text-success" />
						<div>
							<p class="leading-7">Rent near the office, not near the park</p>
							<p class="mt-1 leading-7 text-muted-foreground">
								Because a ten-minute commute beats a quieter street, and the rent is about the same.
							</p>
						</div>
					</div>
				</div>
			{/snippet}
		</Reached>

		<Reached number={4} title="Take someone along">
			{#snippet text()}
				<p>
					Send a link and walk the same road, each at your own pace. You see how far the other one
					is, and nothing else of what they keep in Sketchroad.
				</p>
			{/snippet}
			{#snippet picture()}
				<div class="grid gap-6 rounded-2xl border bg-card p-6">
					{#each walkers as w (w.name)}
						<div class="flex items-center gap-4">
							<PersonMark name={w.name} me={w.me} class="size-9 shrink-0" />
							<div class="min-w-0 flex-1">
								<p class="text-sm text-muted-foreground">{w.name}, {w.at} of 6 stops</p>
								<RoadLine stops={line(['', '', '', '', '', ''], w.at)} />
							</div>
						</div>
					{/each}
				</div>
			{/snippet}
		</Reached>

		<Reached number={5} title="Keep the road you walked">
			{#snippet text()}
				<p>
					At the end it becomes a picture: every stop, the day you got there, and your photos along
					the way. Save it, or show someone.
				</p>
				<p>
					Or publish the road, so others can walk it too.
					<a
						href={resolve('/explore')}
						class="text-foreground underline underline-offset-4 hover:text-primary"
					>
						See what people have drawn
					</a>.
				</p>
			{/snippet}
			{#snippet picture()}
				<img
					src="/keepsake.png"
					alt="A finished road drawn by hand, with the day each stop was reached and three photos"
					width="999"
					height="1170"
					loading="lazy"
					class="h-auto w-full rounded-2xl border"
				/>
			{/snippet}
		</Reached>
	</ol>
	<SpineEnd goal="Now yours" />
	<div class="pt-5 pb-20 pl-16 sm:pl-20">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
		<Button size="lg" href={start}>Draw your first road <ArrowRight /></Button>
		<Button size="lg" variant="ghost" href={resolve('/tour')}>What can I use it for?</Button>
	</div>

	<section class="border-t py-16" aria-labelledby="questions">
		<h2 id="questions" class="text-2xl font-semibold tracking-tight">Before you start</h2>
		<dl class="mt-8 grid grid-cols-1 gap-x-16 gap-y-9 md:grid-cols-2">
			{#each answers as [question, answer] (question)}
				<div>
					<dt class="text-[17px] font-medium">{question}</dt>
					<dd class="mt-1.5 leading-7 text-pretty text-muted-foreground">{answer}</dd>
				</div>
			{/each}
		</dl>
	</section>
</main>
<footer class="border-t">
	<nav
		class="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-4 py-8 text-sm text-muted-foreground sm:px-6 lg:px-10"
		aria-label="More"
	>
		<a href={resolve('/tour')} class="hover:text-foreground">How to use it</a>
		<a href={resolve('/connect')} class="hover:text-foreground">ChatGPT &amp; Claude</a>
		<a href={resolve('/explore')} class="hover:text-foreground">Explore roadmaps</a>
		<a href={resolve('/(auth)/login')} class="hover:text-foreground">Log in</a>
		<a href={resolve('/(auth)/register')} class="hover:text-foreground">Create an account</a>
	</nav>
</footer>
