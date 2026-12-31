// What the rich editor understands. Only what Sketchroad can save and show:
// headings 1–3, lists, to-dos with steps, quotes, code, tables, dividers, bold,
// italic, struck through, inline code, links and uploaded images.

import { Extension, type AnyExtension, type Mark } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import Image from '@tiptap/extension-image';
import { pictureStyle } from '#lib/markdown.js';
import { TOKEN, tokenClass } from './tokens.js';

// #project, @date and +tag, shown as soft chips while writing (never inside code)
const Tokens = Extension.create({
	name: 'notoTokens',
	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: new PluginKey('notoTokens'),
				props: {
					decorations(state) {
						const decos: Decoration[] = [];
						state.doc.descendants((node, pos) => {
							if (node.type.name === 'codeBlock') return false;
							if (!node.isText || node.marks.some((m) => m.type.name === 'code')) return;
							for (const m of (node.text ?? '').matchAll(TOKEN)) {
								const from = pos + m.index + m[1].length;
								const cls = tokenClass[m[2][0] as keyof typeof tokenClass];
								decos.push(Decoration.inline(from, from + m[2].length, { class: cls }));
							}
						});
						return DecorationSet.create(state.doc, decos);
					}
				}
			})
		];
	}
});

/** A picture while writing: small, with an X in its corner to take it out. */
const Picture = Image.extend({
	addNodeView() {
		return ({ node, editor, getPos }) => {
			const dom = document.createElement('span');
			dom.className = 'picture';
			dom.contentEditable = 'false';
			const img = document.createElement('img');
			img.src = String(node.attrs.src);
			img.alt = String(node.attrs.alt ?? '');
			const { width: w, height: h } = node.attrs as { width?: number; height?: number };
			img.style.cssText = pictureStyle({ w, h }, 128) ?? '';
			const x = document.createElement('button');
			x.type = 'button';
			x.title = 'Remove';
			x.setAttribute('aria-label', `Remove ${img.alt || 'picture'}`);
			// the cursor stays where it is
			x.addEventListener('mousedown', (e) => e.preventDefault());
			x.addEventListener('click', (e) => {
				e.stopPropagation();
				const at = getPos();
				if (at === undefined) return;
				editor
					.chain()
					.focus()
					.deleteRange({ from: at, to: at + node.nodeSize })
					.run();
			});
			dom.append(img, x);
			return { dom, stopEvent: (e) => e.target === x };
		};
	}
});

// code can also be a link or bold, as it often is in documentation
const Kit = StarterKit.extend({
	addExtensions() {
		return (this.parent?.() ?? []).map((e) =>
			e.name === 'code' ? (e as Mark).extend({ excludes: '' }) : e
		);
	}
});

export function extensions(placeholder: () => string): AnyExtension[] {
	return [
		Kit.configure({
			heading: { levels: [1, 2, 3] },
			underline: false,
			hardBreak: false,
			trailingNode: false,
			link: {
				openOnClick: false,
				autolink: true,
				linkOnPaste: true,
				protocols: [],
				isAllowedUri: (url) => /^(https?:\/\/|\/files\/|#\S)/i.test(url)
			}
		}),
		TaskList.configure({ HTMLAttributes: { class: 'task-list' } }),
		TaskItem.configure({ nested: true, HTMLAttributes: { class: 'task-item' } }),
		TableKit.configure({ table: { renderWrapper: true } }),
		Picture.configure({ inline: true, allowBase64: false }),
		Placeholder.configure({
			showOnlyCurrent: true,
			placeholder: ({ editor, node }) => {
				if (node.type.name === 'codeBlock')
					return 'Code… press ↓ at the end, or Enter 3 times, to leave';
				if (editor.isEmpty) return placeholder();
				return node.type.name === 'paragraph' ? 'Type / for headings, lists, code…' : '';
			}
		}),
		Tokens
	];
}
