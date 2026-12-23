import { describe, expect, it } from 'vitest';
import { groupReference, joinNote, noteLabel, readTags, splitNote } from './reference.js';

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
});
