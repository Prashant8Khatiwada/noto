import { describe, expect, it } from 'vitest';
import {
	itemMarkdown,
	plainItem,
	plainRoad,
	plainStep,
	projectMarkdown,
	roadMarkdown,
	stepMarkdown,
	written
} from './copy.js';
import { parseOutline, type RoadNode } from './outline.js';

const node = (title: string, more: Partial<RoadNode> = {}): RoadNode => ({
	id: title,
	parentId: null,
	kind: 'STEP',
	title,
	url: '',
	note: '',
	label: '',
	icon: '',
	done: false,
	item: null,
	children: [],
	...more
});
const road = {
	title: 'AI',
	description: 'In five months',
	stages: [
		node('Backend', {
			label: 'Month 1',
			note: 'Go fast.\n\n![p](/files/1)',
			children: [
				node('Python', {
					done: true,
					note: 'Skip the basics',
					children: [node('A [good] book', { url: 'https://a.io/x_(y)' })]
				}),
				node('Docs', { kind: 'LINK', url: 'https://b.io' })
			]
		})
	]
};
const HERE = 'https://road.io';

describe('copying', () => {
	it('writes a roadmap as Markdown, steps under their stop', () => {
		expect(roadMarkdown(plainRoad(road, HERE))).toBe(`# AI

In five months

## Month 1: Backend

Go fast.

![p](https://road.io/files/1)

- [x] Python
  Skip the basics
  - [ ] [A \\[good\\] book](https://a.io/x_%28y%29)
- [Docs](https://b.io)`);
	});

	it('says the same as JSON, without ids or what is empty', () => {
		expect(JSON.parse(written('json', plainRoad(road, HERE), roadMarkdown))).toEqual({
			title: 'AI',
			description: 'In five months',
			roadmap: [
				{
					label: 'Month 1',
					title: 'Backend',
					done: false,
					note: 'Go fast.\n\n![p](https://road.io/files/1)',
					steps: [
						{
							title: 'Python',
							done: true,
							note: 'Skip the basics',
							steps: [{ title: 'A [good] book', done: false, url: 'https://a.io/x_(y)' }]
						},
						{ kind: 'link', title: 'Docs', url: 'https://b.io' }
					]
				}
			]
		});
	});

	it('one step can be pasted as a list again', () => {
		const text = stepMarkdown(plainStep(road.stages[0].children[0], HERE));
		expect(parseOutline(text)[0]).toMatchObject({ level: 0, title: 'Python' });
	});

	it('keeps what was said about a stop in the project', () => {
		const said = new Map([['Python', { outcome: 'Easy', replies: ['One\nTwo'] }]]);
		expect(stepMarkdown(plainStep(road.stages[0].children[0], HERE, said))).toContain(
			'  Skip the basics\n\n  **Outcome:** Easy\n\n  > One\n  > Two\n  - [ ]'
		);
	});

	const todo = plainItem(
		{
			type: 'TODO',
			status: 'DONE',
			body: 'Buy wood\nOak',
			day: new Date('2027-01-02'),
			resolution: 'Pine',
			children: [
				{ type: 'TODO', status: 'OPEN', body: 'Measure' },
				{ type: 'NOTE', status: null, body: 'Shop is shut' }
			]
		},
		HERE
	);
	it('writes a to-do with its steps, outcome and replies', () => {
		expect(itemMarkdown(todo)).toBe(
			'- [x] Buy wood (2027-01-02)\n  Oak\n  - [ ] Measure\n  **Outcome:** Pine\n\n  > Shop is shut'
		);
	});

	it('leaves out the parts a project does not have', () => {
		const bare = { roadmap: [], questions: [], notes: [], decisions: [] };
		expect(projectMarkdown({ title: 'Shed', status: 'active', ...bare, todos: [todo] })).toMatch(
			/^# Shed\n\n## To-dos\n\n- \[x\] Buy wood/
		);
	});
});
