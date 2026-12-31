<script lang="ts">
	// The one writing box: formatting shows as you type (like Notion), and what
	// it gives back is Sketchroad's plain line text, so saving and reading don't change.
	//   [  at the start of a line -> a to-do checkbox     /  -> headings, lists, code…
	//   #  projects and @ dates when the page offers them  Tab in a to-do -> a step
	//   Enter on a plain line -> onsubmit                  Shift+Enter -> a new line
	import { untrack } from 'svelte';
	import { Editor } from '@tiptap/core';
	import { TextSelection } from '@tiptap/pm/state';
	import { codeKey, fenceOf } from '#lib/editor/code.js';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Hash from '@lucide/svelte/icons/hash';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { toast } from 'svelte-sonner';
	import { looksLikeMarkdown } from '#lib/markdown.js';
	import { findTrigger, matchCommands, type Trigger } from '#lib/capture/editor.js';
	import { MAX_DOC } from '#lib/docs.js';
	import { markdownFromHtml } from '#lib/editor/from-html.js';
	import { docToText, inlineNodes, textToDoc } from '#lib/editor/doc.js';
	import { extensions } from '#lib/editor/extensions.js';
	import {
		FORMATS,
		type Format,
		type MenuItem,
		type RichTextApi,
		type Suggest
	} from '#lib/editor/types.js';
	import { copyPictures, filesOf, uploadAsMarkdown } from '#lib/components/items/upload.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		value?: string;
		/** submitted with the form, as a hidden field */
		name?: string;
		label: string;
		placeholder?: string;
		describedby?: string;
		autofocus?: boolean;
		/** off: Enter is a new line, only Cmd+Enter submits */
		enterSaves?: boolean;
		/** where on the screen it was clicked open: the caret goes there */
		caret?: { x: number; y: number };
		/** classes for the writing area (padding, size, min and max height) */
		class?: string;
		/** Enter on a plain line, or Cmd/Ctrl+Enter anywhere */
		onsubmit?: () => void;
		oncancel?: () => void;
		oninput?: () => void;
		suggest?: Suggest;
		/** text was pasted (md: with the formatting it had); return true to handle it yourself */
		onpastetext?: (text: string, md: string) => boolean;
		/** more to pick after "/", that does something for the page */
		commands?: { key: string; label: string; hint: string; run: () => void }[];
		/** new text from the page doesn't take the cursor */
		quiet?: boolean;
		uploading?: number;
		api?: RichTextApi;
	};
	let {
		value = $bindable(''),
		name,
		label,
		placeholder = '',
		describedby,
		autofocus = false,
		enterSaves = true,
		caret,
		class: className,
		onsubmit,
		oncancel,
		oninput,
		suggest,
		onpastetext,
		commands = [],
		quiet = false,
		uploading = $bindable(0),
		api = $bindable()
	}: Props = $props();

	let wrap = $state<HTMLDivElement>();
	let host = $state<HTMLDivElement>();
	let editor = $state.raw<Editor | null>(null);
	// the text we last gave out, to tell our own updates from the page's
	let emitted = '';

	// ---- the menu at the caret
	let trigger = $state<Trigger | null>(null);
	let from = 0;
	let active = $state(0);
	let pos = $state({ left: 0, top: 0, bottom: 0, above: false });
	const menu = $derived.by((): MenuItem[] => {
		if (!trigger) return [];
		if (trigger.kind !== 'command') return suggest?.(trigger) ?? [];
		const q = trigger.query;
		return [
			...matchCommands(q).map(({ key, label, hint, insert }) => ({ key, label, hint, insert })),
			...commands
				.filter((c) => c.key.startsWith(q) || c.label.toLowerCase().includes(q))
				.map(({ key, label, hint }) => ({ key, label, hint, insert: '' }))
		];
	});
	const menuLabel = $derived(
		trigger?.kind === 'project' ? 'Projects' : trigger?.kind === 'date' ? 'Dates' : 'Commands'
	);

	function refresh() {
		const ed = editor;
		if (!ed || !wrap) return;
		const sel = ed.state.selection;
		const { empty } = sel;
		const at = sel.$from;
		const parent = at.parent;
		if (!empty || !parent.isTextblock || parent.type.name === 'codeBlock' || ed.isActive('code')) {
			trigger = null;
			return;
		}
		const t = findTrigger(parent.textBetween(0, at.parentOffset, undefined, '\ufffc'));
		// a cell holds one line: no headings or lists in it
		trigger = t && (t.kind === 'command' ? !ed.isActive('table') : suggest) ? t : null;
		active = 0;
		if (!trigger) return;
		from = at.start() + trigger.start;
		const c = ed.view.coordsAtPos(at.pos);
		// under the caret, or above it when there's no room below
		pos = {
			left: Math.max(8, Math.min(c.left, innerWidth - 296)),
			top: c.bottom + 6,
			above: c.bottom + 300 > innerHeight && c.top > 300,
			bottom: innerHeight - c.top + 6
		};
	}

	function command(key: string) {
		const c = editor!.chain().focus();
		if (key === 'h1' || key === 'h2' || key === 'h3')
			c.setHeading({ level: Number(key[1]) as 1 | 2 | 3 });
		else if (key === 'todo') c.toggleTaskList();
		else if (key === 'question') c.insertContent({ type: 'text', text: '? ' });
		else if (key === 'ul') c.toggleBulletList();
		else if (key === 'ol') c.toggleOrderedList();
		else if (key === 'quote') c.toggleBlockquote();
		else if (key === 'code') c.toggleCodeBlock();
		else if (key === 'hr') c.setHorizontalRule();
		c.run();
	}

	function pick(item: MenuItem) {
		const ed = editor;
		if (!ed || !trigger) return;
		const kind = trigger.kind;
		const to = ed.state.selection.from;
		trigger = null;
		if (kind === 'command') {
			ed.chain().focus().deleteRange({ from, to }).run();
			const own = commands.find((c) => c.key === item.key);
			if (own) own.run();
			else command(item.key);
		} else {
			const t = item.insert.replace('|', '');
			ed.chain().focus().insertContentAt({ from, to }, { type: 'text', text: t }).run();
		}
	}

	/** Inside a bullet or numbered list or a quote (where Enter goes on writing). */
	const inList = (ed: Editor, kinds = ['listItem', 'blockquote']) => {
		const at = ed.state.selection.$from;
		for (let d = at.depth; d > 0; d--) if (kinds.includes(at.node(d).type.name)) return true;
		return false;
	};
	// right after "[" made a box, "]" and spaces typed out of habit are dropped
	let justBoxed = false;
	// where ``` just made a code block (a language word may follow)
	let fenceAt: number | null = null;

	function keydown(e: KeyboardEvent): boolean {
		const ed = editor;
		if (!ed || e.isComposing) return false;
		const boxed = justBoxed;
		justBoxed = false;
		if (boxed && (e.key === ']' || e.key === ' ')) {
			const p = ed.state.selection.$from.parent;
			if (p.type.name === 'paragraph' && p.content.size === 0) {
				justBoxed = true;
				return true;
			}
		}
		if (menu.length) {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				active = (active + (e.key === 'ArrowDown' ? 1 : menu.length - 1)) % menu.length;
				return true;
			}
			if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
				pick(menu[active]);
				return true;
			}
			if (e.key === 'Escape') {
				trigger = null;
				return true;
			}
		}
		// steps go one level deep: Tab in a step does nothing more
		if (e.key === 'Tab' && !e.shiftKey) {
			const at = ed.state.selection.$from;
			let tasks = 0;
			for (let d = at.depth; d > 0; d--) if (at.node(d).type.name === 'taskItem') tasks++;
			if (tasks >= 2) return true;
		}
		if (e.key === 'Escape') {
			if (oncancel) oncancel();
			else ed.commands.blur();
			return true;
		}
		// in a table: Enter goes to the next cell, as Tab does; Cmd+Enter still saves
		if (ed.isActive('table') && !e.metaKey && !e.ctrlKey) {
			if (e.key !== 'Enter') return false;
			ed.commands.goToNextCell();
			return true;
		}
		const sel = ed.state.selection;
		const { empty } = sel;
		const at = sel.$from;

		// inside a code block: brackets, quotes, indent, Tab (see editor/code.ts)
		if (
			at.parent.type.name === 'codeBlock' &&
			sel.$to.parent === at.parent &&
			!e.metaKey &&
			!e.ctrlKey &&
			!e.altKey &&
			(e.key.length === 1 || ['Backspace', 'Enter', 'Tab'].includes(e.key))
		) {
			const base = at.start();
			// right after ```: one word on the first line, then Enter, names the language
			const fresh = fenceAt === base;
			if (e.key === 'Enter') fenceAt = null;
			const word = at.parent.textContent;
			if (fresh && e.key === 'Enter' && sel.to === at.end() && /^[\w+#-]{1,20}$/.test(word)) {
				ed.chain()
					.deleteRange({ from: base, to: at.end() })
					.updateAttributes('codeBlock', { language: word.toLowerCase() })
					.run();
				return true;
			}
			const edit = codeKey(
				e.key,
				at.parent.textContent,
				sel.from - base,
				sel.to - base,
				e.shiftKey
			);
			if (!edit) return false;
			if ('exit' in edit) {
				const end = at.end();
				ed.view.dispatch(ed.state.tr.delete(end - edit.trim, end));
				ed.commands.exitCode();
			} else {
				const tr = ed.state.tr.insertText(edit.insert, base + edit.from, base + edit.to);
				const head = base + edit.caret;
				tr.setSelection(TextSelection.create(tr.doc, head, base + (edit.caretEnd ?? edit.caret)));
				ed.view.dispatch(tr.scrollIntoView());
			}
			return true;
		}

		// ``` on a line of its own: a code block (at the third backtick, or Enter after ```lang)
		const plainLine =
			at.parent.type.name === 'paragraph' && !inList(ed, ['listItem', 'taskItem', 'blockquote']);
		if (plainLine && empty && !e.metaKey && !e.ctrlKey) {
			const line = at.parent.textContent;
			const fence =
				e.key === '`' && line === '``' && at.parentOffset === 2
					? { language: null }
					: e.key === 'Enter' && !e.shiftKey
						? fenceOf(line)
						: null;
			if (fence) {
				ed.chain()
					.deleteRange({ from: at.start(), to: at.end() })
					.setCodeBlock(fence.language ? { language: fence.language } : undefined)
					.run();
				if (!fence.language) fenceAt = ed.state.selection.$from.start();
				return true;
			}
		}

		const inCode = at.parent.type.name === 'codeBlock';
		if (e.key === 'Enter') {
			if (e.metaKey || e.ctrlKey) {
				if (!onsubmit) return false;
				onsubmit();
				return true;
			}
			if (e.shiftKey) {
				// a new line, never a save
				if (inCode) return false;
				ed.commands.first(({ commands }) => [
					() => commands.splitListItem('taskItem'),
					() => commands.splitListItem('listItem'),
					() => commands.liftEmptyBlock(),
					() => commands.splitBlock()
				]);
				return true;
			}
			// lists, quotes, headings and code: Enter goes on writing; a to-do line saves
			if (onsubmit && enterSaves && at.parent.type.name === 'paragraph' && !inList(ed)) {
				onsubmit();
				return true;
			}
			return false;
		}
		// "[" on an empty line: a to-do box at once (Cmd+Z gives the bracket back)
		if (
			e.key === '[' &&
			!e.metaKey &&
			!e.ctrlKey &&
			!e.altKey &&
			empty &&
			at.parent.type.name === 'paragraph' &&
			at.parent.content.size === 0 &&
			!inList(ed, ['listItem', 'taskItem', 'blockquote'])
		) {
			ed.chain().toggleTaskList().run();
			justBoxed = true;
			return true;
		}
		return false;
	}

	async function insertFiles(files: File[]) {
		if (!files.length) return;
		uploading += files.length;
		for (const file of files) {
			if (isMarkdownFile(file)) {
				const text = (await file.text()).trim();
				uploading--;
				if (onpastetext?.(text, text)) continue;
				editor
					?.chain()
					.focus()
					.insertContent(textToDoc(text).content ?? [])
					.run();
				void addPictures(text);
				continue;
			}
			const md = await uploadAsMarkdown(file);
			uploading--;
			if (!md || !editor) continue;
			editor
				.chain()
				.focus()
				.insertContent([...inlineNodes(md), { type: 'text', text: ' ' }])
				.run();
		}
	}
	/** Code copied in VS Code or on LeetCode says what language it is: it becomes a code block. */
	function pasteCode(code: string, from: string) {
		const mode = /"mode":"([\w+#-]+)"/.exec(from)?.[1];
		if (!editor || !mode || /^(markdown|plaintext)$/.test(mode) || !code.trim().includes('\n'))
			return false;
		if (editor.isActive('codeBlock')) return false;
		editor.commands.insertContent([
			{
				type: 'codeBlock',
				attrs: { language: mode },
				content: [{ type: 'text', text: code.replace(/\r\n?/g, '\n').replace(/\s+$/, '') }]
			},
			{ type: 'paragraph' }
		]);
		return true;
	}
	/** Markdown shows as what it means at once, instead of as # and ** until it's saved. */
	function pasteMarkdown(text: string, sure = false) {
		const ed = editor;
		if (!ed || ed.isActive('codeBlock') || ed.isActive('code') || ed.isActive('table'))
			return false;
		if (!sure && !looksLikeMarkdown(text)) return false;
		const content = textToDoc(text.trim()).content ?? [];
		const one = content.length === 1 && content[0].type === 'paragraph';
		// a line to go on writing on
		if (content.at(-1)?.type === 'table') content.push({ type: 'paragraph' });
		ed.commands.insertContent(one ? (content[0].content ?? []) : content);
		void addPictures(text);
		return true;
	}
	/** what the loader says, when it's more than a file being uploaded */
	let doing = $state('');
	/** The text is there at once, its pictures as links; each turns into the picture when it's here. */
	async function addPictures(md: string) {
		const ed = editor;
		uploading++;
		await copyPictures(
			md,
			({ alt, src, url, w, h }) => {
				if (!ed || ed.isDestroyed) return false;
				const { tr, schema } = ed.state;
				const at: [number, number][] = [];
				ed.state.doc.descendants((n, pos) => {
					const link = n.marks.find((m) => m.type.name === 'link');
					if (link?.attrs.href === src && n.text === (alt || src)) at.push([pos, n.nodeSize]);
				});
				for (const [pos, size] of at.reverse())
					tr.replaceWith(
						pos,
						pos + size,
						schema.nodes.image.create({ src: url, alt, width: w, height: h })
					);
				// undoing the paste takes them away with the text
				if (at.length) ed.view.dispatch(tr.setMeta('addToHistory', false));
				return true;
			},
			(done, all) => (doing = `Adding pictures: ${done} of ${all}`)
		);
		doing = '';
		uploading--;
	}

	/** from here on (characters, HTML included) a paste takes long enough to say so */
	const SLOW = 50_000;
	/** A long page keeps the browser busy: the loader is drawn first, then it's pasted. */
	function pasteSlowly(e: ClipboardEvent) {
		const plain = e.clipboardData?.getData('text/plain') ?? '';
		const html = e.clipboardData?.getData('text/html') ?? '';
		const code = e.clipboardData?.getData('vscode-editor-data') ?? '';
		if (filesOf(e).length || plain.length + html.length < SLOW) return false;
		e.preventDefault();
		uploading++;
		doing = 'Pasting…';
		requestAnimationFrame(() =>
			setTimeout(() => {
				doing = '';
				const ed = editor;
				try {
					if (!ed || takeText(plain, html, code)) return;
					if (html && !ed.isActive('codeBlock')) ed.view.pasteHTML(html);
					else ed.view.pasteText(plain);
				} catch (e) {
					// the browser won't paste it any more: the words at least are never lost
					console.error(e);
					ed?.view.pasteText(plain);
				} finally {
					uploading--;
				}
			})
		);
		return true;
	}
	/** False when it's nothing special, for the editor to paste as it does. */
	function takeText(plain: string, copied: string, from: string) {
		if (pasteCode(plain, from)) return true;
		// in a code block it's the text alone that counts
		const inCode = editor?.isActive('codeBlock') || editor?.isActive('code');
		const html = inCode ? '' : copied;
		const md = markdownFromHtml(html, plain);
		if (!inCode && onpastetext?.(plain, md ?? plain)) return true;
		return pasteMarkdown(md ?? plain, !!md);
	}
	// saved now, pictures still on their way would stay links
	$effect(() => {
		const form = host?.closest('form');
		if (!form || !uploading) return;
		const wait = (e: SubmitEvent) => {
			e.preventDefault();
			e.stopImmediatePropagation();
			toast.info('Still adding what you pasted. Save it in a moment.');
		};
		form.addEventListener('submit', wait, true);
		return () => form.removeEventListener('submit', wait, true);
	});
	/** A Markdown file is text to go on with, not something to attach. */
	const isMarkdownFile = (f: File) => /\.(md|markdown)$/i.test(f.name) && f.size <= MAX_DOC;
	function takeFiles(e: ClipboardEvent | DragEvent) {
		const files = filesOf(e);
		if (!files.length) return false;
		e.preventDefault();
		void insertFiles(files);
		return true;
	}

	function start(ed: Editor) {
		const at = caret && ed.view.posAtCoords({ left: caret.x, top: caret.y })?.pos;
		ed.commands.setTextSelection(at ?? ed.state.doc.content.size);
		ed.view.focus(); // at once, so nothing typed next is lost
	}

	// ---- the editor itself, made once the element exists
	$effect(() => {
		if (!host) return;
		const el = host;
		const ed = untrack(
			() =>
				new Editor({
					element: el,
					extensions: extensions(() => placeholder),
					content: textToDoc(value),
					editorProps: {
						attributes: {
							role: 'textbox',
							'aria-multiline': 'true',
							'aria-label': label,
							...(describedby && { 'aria-describedby': describedby }),
							spellcheck: 'true',
							class: cn('rich outline-none', className)
						},
						handleKeyDown: (_view, e) => keydown(e),
						handlePaste: (_view, e) => {
							const data = e.clipboardData;
							if (!data) return false; // pasteSlowly has seen it already
							if (takeFiles(e)) return true;
							const get = (type: string) => data.getData(type);
							return takeText(get('text/plain'), get('text/html'), get('vscode-editor-data'));
						},
						handleDOMEvents: { paste: (_view, e) => pasteSlowly(e) },
						handleDrop: (_view, e) => takeFiles(e)
					},
					onUpdate: ({ editor: e }) => {
						emitted = docToText(e.getJSON());
						value = emitted;
						oninput?.();
						refresh();
					},
					onSelectionUpdate: refresh,
					onTransaction: ({ editor: e }) => look(e),
					onBlur: () => setTimeout(() => (trigger = null), 150)
				})
		);
		emitted = docToText(ed.getJSON());
		editor = ed;
		// untracked: moving the caret reads `editor`, and this would run for ever
		untrack(() => autofocus && start(ed));
		return () => {
			ed.destroy();
			editor = null;
		};
	});

	// the page set new text (cleared after saving, or tidied up by AI)
	$effect(() => {
		const v = value;
		const ed = editor;
		if (!ed || v === emitted) return;
		untrack(() => {
			emitted = v;
			ed.commands.setContent(textToDoc(v), { emitUpdate: false });
			if (v && !quiet) ed.commands.focus('end');
		});
	});
	// a new placeholder shows at once
	$effect(() => {
		void placeholder;
		const ed = untrack(() => editor);
		if (ed && !ed.isDestroyed) ed.view.dispatch(ed.state.tr.setMeta('placeholder', true));
	});
	$effect(() => {
		// focusing moves the caret, which reads state of ours: not a reason to run again
		if (autofocus && editor) untrack(() => editor && start(editor));
	});

	function mark(m: string) {
		const ed = editor;
		if (!ed) return;
		ed.view.focus(); // at once, so nothing typed next is lost
		const parent = ed.state.selection.$from.parent;
		if (m === '[]') return command('todo');
		// these two only mean something at the start of a line
		if ((m === '?' || m === '/') && parent.content.size) ed.commands.splitBlock();
		if (m === '?') return command('question');
		const at = ed.state.selection.$from;
		const before = at.parent.textBetween(0, at.parentOffset);
		ed.commands.insertContent({ type: 'text', text: /\S$/.test(before) ? ` ${m}` : m });
		refresh();
	}

	// ---- for a page with buttons of its own
	const NODES: Record<Format, [string, object?]> = {
		h1: ['heading', { level: 1 }],
		h2: ['heading', { level: 2 }],
		bold: ['bold'],
		italic: ['italic'],
		ul: ['bulletList'],
		ol: ['orderedList'],
		todo: ['taskList'],
		quote: ['blockquote'],
		code: ['codeBlock'],
		table: ['table'],
		hr: ['horizontalRule']
	};
	let current = $state.raw<Format[]>([]);
	function look(ed: Editor) {
		const now = FORMATS.filter((f) => ed.isActive(...NODES[f]));
		if (now.join() !== current.join()) current = now;
	}
	function format(what: Format) {
		const ed = editor;
		if (!ed) return;
		const c = ed.chain().focus();
		if (what === 'bold') c.toggleBold().run();
		else if (what === 'italic') c.toggleItalic().run();
		else if (what === 'h1' || what === 'h2')
			c.toggleHeading({ level: what === 'h1' ? 1 : 2 }).run();
		else if (what === 'table') {
			if (ed.isActive('table')) c.deleteTable().run();
			else c.insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run();
		} else command(what);
	}

	api = {
		format,
		get active() {
			return current;
		},
		focus: () => editor?.commands.focus('end'),
		mark,
		insertFiles
	};
</script>

<div class="relative" bind:this={wrap}>
	{#if name}<input type="hidden" {name} {value} />{/if}
	<div bind:this={host}></div>
	{#if !editor}
		<!-- the same size before the editor loads, so nothing jumps -->
		<div class={cn('rich text-muted-foreground', className)} aria-hidden="true">
			<p>{value || placeholder}</p>
		</div>
	{/if}
	{#if uploading}
		<!-- no height of its own, and in sight at the end of a long text -->
		<div class="pointer-events-none sticky bottom-2 z-10 flex h-0 items-end justify-end px-3">
			<p
				role="status"
				class="flex shrink-0 items-center gap-2 rounded-full border bg-popover px-3 py-1 text-[13px] leading-5 text-popover-foreground shadow-sm"
			>
				<LoaderCircle class="size-3.5 animate-spin" />
				{doing || 'Uploading…'}
			</p>
		</div>
	{/if}
	{#if menu.length}
		<!-- a popover: above everything, and never cut off by what the box is in -->
		<ul
			popover="manual"
			{@attach (el: HTMLElement) => el.showPopover()}
			class="fixed m-0 max-h-72 w-72 overflow-y-auto rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-md"
			style:left="{pos.left}px"
			style:right="auto"
			style:top={pos.above ? 'auto' : `${pos.top}px`}
			style:bottom={pos.above ? `${pos.bottom}px` : 'auto'}
			role="listbox"
			aria-label={menuLabel}
		>
			{#each menu as item, i (item.key)}
				<li role="option" aria-selected={i === active}>
					<button
						type="button"
						class={cn(
							'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left',
							i === active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
						)}
						onmousedown={(e) => {
							e.preventDefault();
							pick(item);
						}}
					>
						{#if trigger?.kind === 'project'}
							<Hash class="size-3.5 text-muted-foreground" />
						{:else if trigger?.kind === 'date'}
							<CalendarDays class="size-3.5 text-muted-foreground" />
						{:else}
							<span
								class="grid h-5 min-w-6 place-items-center rounded border bg-muted px-1 font-mono text-[11px] text-muted-foreground"
							>
								{item.hint}
							</span>
						{/if}
						<span class="truncate">{item.label}</span>
						{#if item.hint && trigger?.kind !== 'command'}
							<span class="ml-auto truncate text-xs text-muted-foreground">{item.hint}</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
