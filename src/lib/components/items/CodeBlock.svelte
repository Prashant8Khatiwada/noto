<script lang="ts">
	// Code in a note. JavaScript, TypeScript and Python can be run right there: what they
	// print shows in a terminal under them, where more lines can be typed. Commands for a
	// shell look like one, and Copy takes only what one would type.
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import Play from '@lucide/svelte/icons/play';
	import Square from '@lucide/svelte/icons/square';
	import X from '@lucide/svelte/icons/x';
	import { onDestroy, tick } from 'svelte';
	import { highlight, type Piece } from '#lib/code/highlight.js';
	import { callToTry, isShell, runsAs, shellLines, shellToCopy } from '#lib/code/languages.js';
	import type { Line, Sandbox } from '#lib/code/sandbox.js';
	import { cn } from '#lib/utils.js';

	let { code, lang }: { code: string; lang: string } = $props();

	const runs = $derived(runsAs(lang));
	const shell = $derived(isShell(lang));
	const pieces = $derived(shell ? [] : highlight(code, lang));
	const example = $derived(runs ? callToTry(code, runs) : '');
	const COLOURS: Record<Piece['k'], string> = {
		'': '',
		comment: 'text-code-comment',
		string: 'text-code-string',
		number: 'text-code-string',
		word: 'text-code-word'
	};

	let copied = $state(false);
	async function copy() {
		await navigator.clipboard.writeText(shell ? shellToCopy(code) : code);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}

	let open = $state(false);
	let busy = $state(false);
	let lines = $state.raw<Line[]>([]);
	let typed = $state('');
	let screen = $state<HTMLElement>();
	let input = $state<HTMLInputElement>();
	let box: Sandbox | null = null;
	// a run that was stopped or replaced has nothing more to say
	let turn = 0;
	const history: string[] = [];
	let back = 0;

	async function say(line: Line) {
		// "Getting Python ready" is only of interest until it is
		lines = [...lines.filter((l) => l.k !== 'info' || line.k === 'info'), line].slice(-1000);
		await tick();
		screen?.scrollTo({ top: screen.scrollHeight });
	}
	async function start() {
		if (!runs) return;
		const mine = ++turn;
		box?.close();
		box = null;
		lines = [];
		open = true;
		busy = true;
		const { openSandbox } = await import('#lib/code/sandbox.js');
		const next = await openSandbox(runs, (l) => {
			if (mine === turn) void say(l);
		});
		if (mine !== turn) return next.close();
		box = next;
		await next.run(code);
		if (mine !== turn) return;
		busy = false;
		lines = lines.filter((l) => l.k !== 'info' || l.v.startsWith('More'));
	}
	function stop() {
		turn++;
		box?.close();
		box = null;
		busy = false;
		void say({ k: 'info', v: 'Stopped.' });
	}
	function shut() {
		stop();
		open = false;
	}
	async function enter() {
		const line = typed.trim();
		if (!line || busy) return;
		typed = '';
		history.push(line);
		back = 0;
		if (line === 'clear' || line === 'cls') {
			lines = [];
			return;
		}
		// it was stopped, or ran too long: from the start again
		if (!box) await start();
		const mine = turn;
		busy = true;
		void say({ k: 'typed', v: line });
		await box?.line(line);
		if (mine !== turn) return;
		busy = false;
		await tick();
		input?.focus();
	}
	function key(e: KeyboardEvent) {
		// the keys here are for the terminal, not for the note or list around it
		e.stopPropagation();
		if (e.key === 'Enter' && !e.isComposing) {
			e.preventDefault();
			void enter();
		} else if (e.key === 'c' && e.ctrlKey && busy) stop();
		else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
			back = Math.max(0, Math.min(history.length, back + (e.key === 'ArrowUp' ? 1 : -1)));
			typed = back ? history[history.length - back] : '';
			e.preventDefault();
		}
	}
	onDestroy(() => {
		turn++;
		box?.close();
	});

	const button =
		'flex h-7 items-center gap-1.5 rounded-md px-2 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';
</script>

<!-- a click in here is not a click on the note -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
	data-code
	class={cn(
		'min-w-0 overflow-hidden rounded-lg border text-sm no-underline',
		shell ? 'border-terminal bg-terminal text-terminal-foreground' : 'bg-muted/50 text-foreground'
	)}
	onclick={(e) => e.stopPropagation()}
>
	<div
		class={cn(
			'flex items-center gap-1 border-b py-1 pr-1.5 pl-3 text-xs',
			shell ? 'border-white/10 text-terminal-muted' : 'text-muted-foreground'
		)}
	>
		<span class="mr-auto font-mono">{shell ? 'terminal' : lang || 'code'}</span>
		<button
			type="button"
			class={cn(button, shell && 'hover:bg-white/10 hover:text-terminal-foreground')}
			onclick={copy}
		>
			{#if copied}<Check class="size-3.5" /> Copied{:else}<Copy class="size-3.5" /> Copy{/if}
		</button>
		{#if runs && busy}
			<button type="button" class={cn(button, 'font-medium text-foreground')} onclick={stop}>
				<Square class="size-3 fill-current" /> Stop
			</button>
		{:else if runs}
			<button type="button" class={cn(button, 'font-medium text-foreground')} onclick={start}>
				<Play class="size-3.5 fill-current" />
				{open ? 'Run again' : 'Run'}
			</button>
		{/if}
	</div>

	<!-- one line of markup each, because <pre> shows every space between them -->
	{#if shell}
		<pre
			class="overflow-x-auto p-3 font-mono text-[13px] leading-5">{#each shellLines(code) as l, i (i)}<span
					class={cn('block min-h-5', !l.command && 'text-terminal-muted')}
					>{#if l.command && l.text.trim() && !l.text.startsWith('#')}<span
							class="text-terminal-prompt select-none"
							aria-hidden="true">$&nbsp;</span
						>{/if}{l.text}</span
				>{/each}</pre>
	{:else}
		<pre class="overflow-x-auto p-3 font-mono text-[13px] leading-5"><code
				>{#each pieces as p, i (i)}{#if p.k}<span class={COLOURS[p.k]}>{p.v}</span
						>{:else}{p.v}{/if}{/each}</code
			></pre>
	{/if}

	{#if open}
		<div class="bg-terminal font-mono text-[13px] leading-5 text-terminal-foreground">
			<div class="flex items-center pt-1 pr-1.5 pl-3 font-sans text-xs text-terminal-muted">
				<span class="mr-auto">{busy ? 'Running…' : 'Output'}</span>
				<button
					type="button"
					class="grid size-7 place-items-center rounded-md outline-none hover:bg-white/10 hover:text-terminal-foreground focus-visible:ring-2 focus-visible:ring-ring"
					aria-label="Close the terminal"
					onclick={shut}
				>
					<X class="size-3.5" />
				</button>
			</div>
			<div
				bind:this={screen}
				class="max-h-72 overflow-auto px-3 pb-1 break-words whitespace-pre-wrap"
				role="log"
				aria-label="Output"
			>
				{#each lines as l, i (i)}
					<div
						class={cn(
							l.k === 'err' && 'text-terminal-error',
							l.k === 'info' && 'text-terminal-muted',
							l.k === 'value' && 'text-terminal-value'
						)}
					>
						{#if l.k === 'typed'}<span class="text-terminal-prompt select-none">
								&gt;&nbsp;
							</span>{/if}{l.v || '\u00a0'}
					</div>
				{:else}
					{#if !busy}
						<div class="text-terminal-muted">It ran, and printed nothing.</div>
					{/if}
				{/each}
			</div>
			<label class="flex items-center gap-1 px-3 pt-1 pb-3">
				<span class="text-terminal-prompt select-none" aria-hidden="true">&gt;</span>
				<input
					bind:this={input}
					bind:value={typed}
					onkeydown={key}
					aria-label="A line to run"
					placeholder={example ? `try ${example}` : 'type a line and press Enter'}
					autocomplete="off"
					autocapitalize="off"
					spellcheck="false"
					class="min-w-0 flex-1 bg-transparent pl-1 outline-none placeholder:text-terminal-muted"
				/>
			</label>
		</div>
	{/if}
</div>
