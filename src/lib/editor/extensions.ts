// What the rich editor understands. Only what Noto can save and show:
// headings 1–3, lists, to-dos with steps, quotes, code, dividers, bold,
// italic, inline code, links and uploaded images.

import { Extension, type AnyExtension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import Image from '@tiptap/extension-image';

// #project, @date and +tag, shown as soft chips while writing (never inside code)
const TOKEN = /(^|\s)(#[a-z0-9][a-z0-9-]*|@[a-z0-9]+|\+[a-z][a-z0-9-]*)/gi;
const tokenClass = { '#': 'tok tok-project', '@': 'tok tok-date', '+': 'tok tok-tag' } as const;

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

export function extensions(placeholder: () => string): AnyExtension[] {
	return [
		StarterKit.configure({
			heading: { levels: [1, 2, 3] },
			strike: false,
			underline: false,
			hardBreak: false,
			trailingNode: false,
			link: {
				openOnClick: false,
				autolink: true,
				linkOnPaste: true,
				protocols: [],
				isAllowedUri: (url) => /^(https?:\/\/|\/files\/)/i.test(url)
			}
		}),
		TaskList.configure({ HTMLAttributes: { class: 'task-list' } }),
		TaskItem.configure({ nested: true, HTMLAttributes: { class: 'task-item' } }),
		Image.configure({ inline: true, allowBase64: false }),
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
