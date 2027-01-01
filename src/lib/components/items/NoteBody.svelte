<script lang="ts">
	// A sticky note as you read it: the same document, elements and styles as the
	// editor, so nothing moves when you click to write. Boxes can be ticked here.
	import type { JSONContent } from '@tiptap/core';
	import { resolve } from '$app/paths';
	import { docToText, textToDoc } from '#lib/editor/doc.js';
	import { pdfName, pictureStyle } from '#lib/markdown.js';
	import { TOKEN, tokenClass } from '#lib/editor/tokens.js';

	let { text, ontick }: { text: string; ontick: (text: string) => void } = $props();
	const doc = $derived(textToDoc(text));

	function tick(node: JSONContent) {
		const was = !!node.attrs?.checked;
		node.attrs = { ...node.attrs, checked: !was };
		const next = docToText(doc);
		node.attrs = { ...node.attrs, checked: was };
		ontick(next);
	}

	/** #project, @date and +tag stand out here too. */
	function pieces(t: string) {
		const out: { t: string; cls?: string }[] = [];
		let at = 0;
		for (const m of t.matchAll(TOKEN)) {
			const from = m.index + m[1].length;
			if (from > at) out.push({ t: t.slice(at, from) });
			out.push({ t: m[2], cls: tokenClass[m[2][0] as keyof typeof tokenClass] });
			at = from + m[2].length;
		}
		if (at < t.length) out.push({ t: t.slice(at) });
		return out;
	}
	const mark = (n: JSONContent, type: string) => n.marks?.find((m) => m.type === type);
	const words = (n: JSONContent): string =>
		n.text ?? (n.content ?? []).map((c) => words(c)).join('');
	// uploaded files live under the app's base path; other links are left alone
	const url = (u: unknown) => {
		const s = String(u);
		return s.startsWith('/files/') ? resolve('/') + s.slice(1) : s;
	};
</script>

{#snippet inline(n: JSONContent)}
	{#if n.type === 'image'}<img
			src={url(n.attrs?.src)}
			alt={String(n.attrs?.alt ?? '')}
			style={pictureStyle({ w: n.attrs?.width as number, h: n.attrs?.height as number }, 128)}
		/>
	{:else if mark(n, 'link')}<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site, or a file of ours --><a
			href={url(mark(n, 'link')?.attrs?.href)}
			target="_blank"
			rel="noopener noreferrer"
			data-pdf={pdfName(String(mark(n, 'link')?.attrs?.href), n.text ?? '')}
			onclick={(e) => e.stopPropagation()}
		>
			{@render styled(n)}
		</a>{:else}{@render styled(n)}{/if}
{/snippet}
{#snippet styled(n: JSONContent)}
	{#if mark(n, 'bold')}<strong>{@render slanted(n)}</strong>{:else}{@render slanted(n)}{/if}
{/snippet}
{#snippet slanted(n: JSONContent)}
	{#if mark(n, 'italic')}<em>{@render plain(n)}</em>{:else}{@render plain(n)}{/if}
{/snippet}
{#snippet plain(n: JSONContent)}
	{#if mark(n, 'code')}<code>
			{n.text}
		</code>{:else}{#each pieces(n.text ?? '') as p, i (i)}{#if p.cls}<span class={p.cls}>
					{p.t}
				</span>{:else}{p.t}{/if}{/each}{/if}
{/snippet}
{#snippet line(n: JSONContent)}
	{#each n.content ?? [] as c, i (i)}{@render inline(c)}{:else}<br />{/each}
{/snippet}

{#snippet block(n: JSONContent)}
	{#if n.type === 'paragraph'}<p>{@render line(n)}</p>
	{:else if n.type === 'heading'}
		<svelte:element this={`h${n.attrs?.level ?? 1}`}>{@render line(n)}</svelte:element>
	{:else if n.type === 'codeBlock'}<pre><code>{words(n)}</code></pre>
	{:else if n.type === 'table'}
		<div class="tableWrapper">
			<table><tbody>{@render blocks(n)}</tbody></table>
		</div>
	{:else if n.type === 'tableRow'}<tr>{@render blocks(n)}</tr>
	{:else if n.type === 'tableHeader' || n.type === 'tableCell'}
		<svelte:element
			this={n.type === 'tableHeader' ? 'th' : 'td'}
			style:text-align={n.attrs?.align as string | null}
		>
			{@render blocks(n)}
		</svelte:element>
	{:else if n.type === 'horizontalRule'}<hr />
	{:else if n.type === 'blockquote'}<blockquote>{@render blocks(n)}</blockquote>
	{:else if n.type === 'bulletList'}<ul>{@render blocks(n)}</ul>
	{:else if n.type === 'orderedList'}
		<ol start={Number(n.attrs?.start ?? 1)}>{@render blocks(n)}</ol>
	{:else if n.type === 'listItem'}<li>{@render blocks(n)}</li>
	{:else if n.type === 'taskList'}<ul class="task-list">{@render blocks(n)}</ul>
	{:else if n.type === 'taskItem'}
		<li class="task-item" data-checked={!!n.attrs?.checked}>
			<label>
				<input
					type="checkbox"
					checked={!!n.attrs?.checked}
					aria-label={words(n.content?.[0] ?? {})}
					onclick={(e) => e.stopPropagation()}
					onchange={() => tick(n)}
				/>
			</label>
			<div>{@render blocks(n)}</div>
		</li>
	{/if}
{/snippet}
{#snippet blocks(n: JSONContent)}
	{#each n.content ?? [] as c, i (i)}{@render block(c)}{/each}
{/snippet}

<div class="rich">{@render blocks(doc)}</div>
