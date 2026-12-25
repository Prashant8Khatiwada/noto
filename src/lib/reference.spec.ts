import { describe, expect, it } from 'vitest';
import {
	groupReference,
	joinNote,
	linkRuns,
	noteLabel,
	notePreview,
	readTags,
	startOf,
	splitNote
} from './reference.js';

describe('reference notes', () => {
	it('splits a note into title, tags and text, and puts it back the same', () => {
		const body = '# AI and agents +resources +ai\n- [MCP](https://modelcontextprotocol.io/)';
		expect(splitNote(body)).toEqual({
			title: 'AI and agents',
			tags: ['resources', 'ai'],
			text: '- [MCP](https://modelcontextprotocol.io/)'
		});
		expect(joinNote(splitNote(body))).toBe(body);
	});

	it('leaves a note without a title alone', () => {
		const body = 'Quiet place +food\nnear the park';
		expect(splitNote(body)).toEqual({ title: '', tags: [], text: body });
		expect(joinNote(splitNote(body))).toBe(body);
		expect(noteLabel(body)).toBe('Quiet place +food');
	});

	it('reads tags however they are typed', () => {
		expect(readTags('Resources, +ai #tools ai')).toEqual(['resources', 'ai', 'tools']);
		expect(readTags('')).toEqual([]);
		expect(readTags('2027')).toBeNull();
	});

	it('groups by tag, untagged titles last, passing thoughts left out', () => {
		const notes = ['# Goal', '# A +skills', '# B +focus +skills', 'just a thought'].map((body) => ({
			body
		}));
		expect(groupReference(notes).map((g) => [g.tag, g.notes.length])).toEqual([
			['skills', 2],
			['focus', 1],
			['', 1]
		]);
	});

	it('starts new notes from the one tagged +template', () => {
		const notes = [{ body: '# A +skills\ntext' }, { body: '# Page +template\nLink:\n## Idea' }];
		expect(startOf(notes)).toEqual({ title: '', text: 'Link:\n## Idea' });
		expect(startOf(notes.slice(0, 1))).toBeUndefined();
	});

	it('previews a note without its Markdown', () => {
		expect(notePreview('# Sites +a\n- [MCP](https://x.io/a)\n- **big** one')).toBe('MCP · big one');
		expect(notePreview('just a line +a')).toBe('');
	});

	it('takes out lists of links, and leaves everything else as text', () => {
		const runs = linkRuns(
			'Read first\n- [MCP](https://www.x.io/a)\n- https://y.org/b\n- not a link'
		);
		expect(runs).toEqual([
			{ text: 'Read first' },
			{
				links: [
					{ label: 'MCP', href: 'https://www.x.io/a', host: 'x.io' },
					{ label: 'y.org/b', href: 'https://y.org/b', host: 'y.org' }
				]
			},
			{ text: '- not a link' }
		]);
		expect(linkRuns('- [bad](javascript:alert(1))')).toEqual([
			{ text: '- [bad](javascript:alert(1))' }
		]);
	});
});

it('a preview leaves out the boxes of a checklist', () => {
	expect(notePreview('# Pack\n- [ ] Boots\n- [x] Jacket\n[ ] Hat')).toBe('Boots · Jacket · Hat');
});
