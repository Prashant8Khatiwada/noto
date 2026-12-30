import { describe, expect, it } from 'vitest';
import { ownRoadSchema } from './schemas/own-road.js';
import { isRoadIcon } from './road-icons.js';
import {
	draftOf,
	drawIcon,
	liftParts,
	linesOfPage,
	newPart,
	newStop,
	todoStop,
	toLines,
	toUrl
} from './road-draft.js';
import { readerKeys, type RoadPage } from './published.js';
import { ROAD_STARTS } from './road-starts.js';

const short = (stops: Parameters<typeof toLines>[0]) =>
	toLines(stops).map((l) => `${l.level}${l.kind[0]} ${l.title}${l.url && ` ${l.url}`}`);

describe('a pasted list', () => {
	it('top lines are stops, the rest is in them', () => {
		expect(
			short(draftOf('Basics\n- Read https://a.io/x\n- https://www.b.io/y\n- Why?\n\nPractise'))
		).toEqual([
			'0S Basics',
			'1S Read https://a.io/x',
			'1S b.io https://www.b.io/y',
			'1Q Why?',
			'0S Practise'
		]);
	});
	it('one heading over everything is not a stop', () => {
		expect(short(draftOf('# Trip\n## Day 1\n- Fly\n## Day 2'))).toEqual([
			'0S Day 1',
			'1S Fly',
			'0S Day 2'
		]);
	});
});

describe('the picture in a ring', () => {
	const named = (title: string, stop = newStop()) => {
		stop.title = title;
		drawIcon(stop);
		return stop.icon;
	};
	it('goes with the name, by whole words', () => {
		expect(named('Flight to Pokhara')).toBe('plane');
		expect(named('Learn React')).toBe('study');
		expect(named('Party with everyone')).toBe('party');
		expect(named('Smartphone')).toBe('');
		expect(draftOf('Cook rice\nXyz').map((s) => s.icon)).toEqual(['food', '']);
	});
	it('changes with the name, but never one chosen by hand', () => {
		const stop = newStop();
		expect(named('Book', stop)).toBe('book');
		expect(named('Boo', stop)).toBe('');
		Object.assign(stop, { icon: 'heart', drew: 'hand' });
		expect(named('Flight', stop)).toBe('heart');
	});
});

describe('saving', () => {
	it('leaves out what is empty and names what has no name', () => {
		const stops = [
			newStop(),
			newStop({ label: 'Day 1' }),
			newStop({ note: 'Only words' }),
			newStop({
				title: 'Sleep',
				parts: [
					newPart(),
					newPart({ kind: 'LINK', url: 'www.inn.com/a' }),
					newPart({ kind: 'CHOICE' }),
					newPart({ level: 2, title: 'Tent' }),
					newPart({ kind: 'CHOICE' }),
					newPart({ level: 2 })
				]
			})
		];
		expect(short(stops)).toEqual([
			'0S Day 1',
			'0S Stop 3',
			'0S Sleep',
			'1L inn.com https://www.inn.com/a',
			'1C Pick one',
			'2S Tent'
		]);
	});
	it('boxes on the page become real ones, not those in code', () => {
		const { note, parts } = liftParts('Hi\n[ ] Pack\n? Rain\n```\n[ ] code\n```');
		expect(note).toBe('Hi\n```\n[ ] code\n```');
		expect(parts.map((p) => p.kind + p.title)).toEqual(['STEPPack', 'QUESTIONRain']);
		expect(liftParts('Why?\n').note).toBe('Why?\n');
	});
	it('a box keeps its picture and its link', () => {
		const file = '![a.png](/files/1)';
		const { parts } = liftParts(
			`[ ] Cash${file}\n[ ] Ask [them](https://x.io/a) **now**\n[ ] ${file}`
		);
		expect(parts.map((p) => [p.title, p.url, p.note])).toEqual([
			['Cash', '', file],
			['Ask them now', 'https://x.io/a', ''],
			['', '', file]
		]);
		expect(short([newStop({ title: 'S', parts })])[3]).toBe('1S Picture or file');
	});
	it('knows an address', () => {
		expect(toUrl('example.com/a')).toBe('https://example.com/a');
		expect(['', 'a b.com', 'javascript:alert(1)', 'word'].map(toUrl)).toEqual(['', '', '', '']);
	});
});

it('every start can be saved as it is', () => {
	for (const s of Object.values(ROAD_STARTS)) {
		const lines = toLines(s.stops());
		const road = { title: s.example, description: '', threadId: '', version: '', lines };
		expect(ownRoadSchema.safeParse(road).success).toBe(true);
		expect(lines.every((l) => !l.icon || isRoadIcon(l.icon))).toBe(true);
	}
});

it('a published page becomes a roadmap, with what was ticked', () => {
	const page: RoadPage = {
		title: 'Bake',
		author: 'Mira',
		intro: '**Hello**',
		stops: [
			{
				phase: 'Week 1',
				title: 'Start',
				day: null,
				note: 'Read this',
				steps: ['See [it](https://a.io)', '![pic](/files/x)'],
				links: [{ label: 'B', url: 'https://b.io' }]
			}
		],
		notes: ['Keep'],
		decisions: []
	};
	const step = readerKeys(page)[0].steps[0];
	const { description, lines, done } = linesOfPage(page, [step]);
	expect(description).toBe('Hello');
	expect(lines.map((l) => [l.level, l.kind, l.title, l.url, l.label])).toEqual([
		[0, 'STEP', 'Start', '', 'Week 1'],
		[1, 'STEP', 'See it', 'https://a.io/', ''],
		[1, 'STEP', 'Picture or file', '', ''],
		[1, 'LINK', 'B', 'https://b.io/', ''],
		[0, 'STEP', 'What Mira decided and kept', '', '']
	]);
	expect(done).toEqual([false, true, false, false, false]);
	expect(
		ownRoadSchema.safeParse({ title: 'x', description, threadId: '', version: '', lines }).success
	).toBe(true);
});

describe('a full published road', () => {
	it('can still be copied, with what was kept in its last stop', () => {
		const stops = Array.from({ length: 80 }, (_, i) => ({
			phase: '',
			title: `S${i}`,
			day: null,
			note: '',
			steps: [],
			links: []
		}));
		const intro = 'See [my site](https://a.io)\n![pic](/files/x)\n**Bold** snake_case';
		const { lines, description } = linesOfPage(
			{ title: 'T', author: 'M', intro, stops, notes: ['n'], decisions: [] },
			[]
		);
		const road = { title: 'x', description, threadId: '', version: '', lines };
		expect(ownRoadSchema.safeParse(road).success).toBe(true);
		expect(lines.at(-1)).toMatchObject({ level: 1, note: 'n' });
		expect(description).toBe('See my site\n\nBold snake_case');
	});
});

it('a to-do becomes a stop, with its steps and links', () => {
	const stop = todoStop({
		id: 't',
		body: 'Week 1 — Read [the guide](https://a.io/g) +ai\nslowly',
		children: [{ id: 's', body: 'Chapter 1: https://a.io/1' }]
	});
	expect(stop).toMatchObject({
		item: 't',
		label: 'Week 1',
		title: 'Read the guide',
		note: 'slowly'
	});
	const parts = stop.parts.map((p) => [p.item, p.kind, p.title, p.url]);
	expect(parts).toEqual([
		['s', 'STEP', 'Chapter 1', 'https://a.io/1'],
		[undefined, 'LINK', 'the guide', 'https://a.io/g']
	]);
	expect(todoStop({ id: 'u', body: 'https://www.b.io/x/', children: [] }).title).toBe('b.io/x');
});

it('a to-do keeps its pictures when it becomes a stop', () => {
	const pic = '![plan.png](/files/1)';
	expect(todoStop({ id: 't', body: `Look at ${pic}\nslowly`, children: [] })).toMatchObject({
		title: 'Look at',
		note: `${pic}\nslowly`
	});
	expect(todoStop({ id: 't', body: pic, children: [] })).toMatchObject({
		title: 'Picture or file',
		note: pic
	});
});
it('an address typed in a name is a link', () => {
	const stops = [
		newStop({
			title: 'Read https://a.io/x',
			parts: [newPart({ title: 'Try https://b.io/y' }), newPart({ title: 'Plain' })]
		})
	];
	expect(short(stops)).toEqual([
		'0S Read',
		'1S Try https://b.io/y',
		'1S Plain',
		'1L a.io/x https://a.io/x'
	]);
});
