import { describe, expect, it } from 'vitest';
import { wholeNote, parseCapture, parseDateWord, tagsOf } from './parse.js';

// 2026-12-21 is a Monday
const today = '2026-12-21';
const one = (text: string) => {
	const items = parseCapture(text, today);
	expect(items).toHaveLength(1);
	return items[0];
};

describe('item type', () => {
	it('plain text is a note', () => {
		expect(one('Viewed three flats')).toMatchObject({ type: 'NOTE', body: 'Viewed three flats' });
	});
	it('[] makes a to-do, with or without the space inside', () => {
		expect(one('[] Renew passport')).toMatchObject({ type: 'TODO', body: 'Renew passport' });
		expect(one('[ ] Renew passport').type).toBe('TODO');
		expect(one('- [ ] Renew passport').type).toBe('TODO');
	});
	it('? makes a question', () => {
		expect(one('? Does the lease allow pets')).toMatchObject({
			type: 'LOOP',
			body: 'Does the lease allow pets'
		});
	});
	it('a question mark inside the text is just text', () => {
		expect(one('Why is this slow?').type).toBe('NOTE');
		expect(one('?no space').type).toBe('NOTE');
	});
});

describe('#project', () => {
	it('is taken out of the text and lowercased', () => {
		expect(one('[] Book van #Move-To-Berlin')).toMatchObject({
			body: 'Book van',
			project: 'move-to-berlin'
		});
	});
	it('works at the start of the line', () => {
		expect(one('#job call recruiter')).toMatchObject({ body: 'call recruiter', project: 'job' });
	});
	it('ignores # in the middle of a word', () => {
		expect(one('issue a#b')).toMatchObject({ body: 'issue a#b', project: null });
	});
});

describe('@date', () => {
	it('no date means undefined (use the default)', () => {
		expect(one('hello').day).toBeUndefined();
	});
	it('today, tomorrow, someday', () => {
		expect(one('x @today').day).toBe('2026-12-21');
		expect(one('x @tomorrow').day).toBe('2026-12-22');
		expect(one('x @tmr').day).toBe('2026-12-22');
		expect(one('x @someday').day).toBeNull();
	});
	it('weekdays are always in the future', () => {
		expect(one('x @fri').day).toBe('2026-12-25');
		expect(one('x @friday').day).toBe('2026-12-25');
		expect(one('x @mon').day).toBe('2026-12-28'); // today is Monday: next Monday
	});
	it('month and day, rolling into next year when past', () => {
		expect(one('x @jan 5').day).toBe('2027-01-05');
		expect(one('x @jan5').day).toBe('2027-01-05');
		expect(one('x @dec 25').day).toBe('2026-12-25');
		expect(one('x @dec 1').day).toBe('2027-12-01');
	});
	it('ISO dates and relative days', () => {
		expect(one('x @2027-03-01').day).toBe('2027-03-01');
		expect(one('x @3d').day).toBe('2026-12-24');
	});
	it('rejects impossible dates and leaves unknown @words in the text', () => {
		expect(one('x @2027-02-30')).toMatchObject({ day: undefined, body: 'x @2027-02-30' });
		expect(one('ping @alex about it')).toMatchObject({
			day: undefined,
			body: 'ping @alex about it'
		});
		expect(one('mail me@example.com').body).toBe('mail me@example.com');
	});
	it('"@fri 3 copies" keeps the number in the text', () => {
		expect(one('[] print @fri 3 copies')).toMatchObject({
			day: '2026-12-25',
			body: 'print 3 copies'
		});
	});
	it('combines with type and project', () => {
		expect(one('[] Book van #move @fri')).toMatchObject({
			type: 'TODO',
			body: 'Book van',
			project: 'move',
			day: '2026-12-25'
		});
	});
	it('parseDateWord handles bad input', () => {
		expect(parseDateWord('ju', undefined, today)).toBeUndefined();
		expect(parseDateWord('feb', '30', today)).toBeUndefined();
	});
});

describe('several lines', () => {
	it('each unindented line is its own item; blank lines are skipped', () => {
		const items = parseCapture('note one\n\n[] task two\n? question three', today);
		expect(items.map((i) => i.type)).toEqual(['NOTE', 'TODO', 'LOOP']);
	});
	it('indented lines under a to-do become checklist steps', () => {
		const [todo] = parseCapture(
			'[] Documents for the visa @fri\n  passport\n\t- bank statement\n  [ ] 2 photos',
			today
		);
		expect(todo).toMatchObject({ type: 'TODO', body: 'Documents for the visa', day: '2026-12-25' });
		expect(todo.steps).toEqual(['passport', 'bank statement', '2 photos']);
	});
	it('indented lines under a note become more lines of that note', () => {
		const items = parseCapture('Flat viewing notes\n  - quiet street\n  - 45 min commute', today);
		expect(items).toHaveLength(1);
		expect(items[0].body).toBe('Flat viewing notes\n- quiet street\n- 45 min commute');
	});
	it('a line with only tags is dropped', () => {
		expect(parseCapture('#move @fri', today)).toEqual([]);
	});
});

describe('blocks that stay together', () => {
	it('a heading starts a note that runs until an empty line', () => {
		const items = parseCapture('# Trip plan\nFly on Friday\n- book hotel\n\nBuy milk', today);
		expect(items).toHaveLength(2);
		expect(items[0]).toMatchObject({
			type: 'NOTE',
			body: '# Trip plan\nFly on Friday\n- book hotel'
		});
		expect(items[1].body).toBe('Buy milk');
	});
	it('a heading line can still carry a #project and @date', () => {
		expect(one('## Packing #move @fri\nboxes')).toMatchObject({
			body: '## Packing\nboxes',
			project: 'move',
			day: '2026-12-25'
		});
	});
	it('a code block stays whole, and tags inside it are left alone', () => {
		const code = '```js\nconst x = 1; // #not-a-tag @fri\n\nconsole.log(x)\n```';
		expect(one(code)).toMatchObject({ type: 'NOTE', body: code, project: null, day: undefined });
	});
	it('a code block joins the note just above it', () => {
		expect(one('The fix:\n```\nnpm ci\n```').body).toBe('The fix:\n```\nnpm ci\n```');
	});
	it('list and quote lines join the note above', () => {
		expect(one('Shopping\n- milk\n- eggs\n1. first\n> quoted').body).toBe(
			'Shopping\n- milk\n- eggs\n1. first\n> quoted'
		);
	});
	it('to-dos are still their own lines', () => {
		const items = parseCapture('Shopping\n[] milk\n- [ ] eggs', today);
		expect(items.map((i) => i.type)).toEqual(['NOTE', 'TODO', 'TODO']);
	});
});

describe('attached files', () => {
	const pdf = '[guide.pdf](/files/0123abcd-0123-4abc-8def-0123456789ab)';
	const img = '![plan](/files/0123abcd-0123-4abc-8def-0123456789ab "300x200")';
	const bodies = (t: string) => parseCapture(t, today).map((i) => i.body);
	it('stay with the words under or above them', () => {
		expect(bodies(`${pdf}\nThe whole course`)).toEqual([`${pdf}\nThe whole course`]);
		expect(bodies(`The whole course\n${pdf}`)).toEqual([`The whole course\n${pdf}`]);
		expect(bodies(`${pdf}\n${img}\nBoth`)).toEqual([`${pdf}\n${img}\nBoth`]);
		expect(bodies(`One\n${pdf}\nTwo`)).toEqual([`One\n${pdf}`, 'Two']);
		expect(bodies(`${pdf}\nOne\nTwo`)).toEqual([`${pdf}\nOne`, 'Two']);
	});
	it('go with a to-do, a question or a title, which keep what they are', () => {
		expect(parseCapture(`${pdf}\n[] Read it #job @fri`, today)).toMatchObject([
			{ type: 'TODO', body: `Read it ${pdf}`, project: 'job', day: '2026-12-25' }
		]);
		expect(parseCapture(`? Is it any good\n${pdf}`, today)).toMatchObject([
			{ type: 'LOOP', body: `Is it any good ${pdf}` }
		]);
		expect(bodies(`${pdf}\n# Course\nall of it`)).toEqual([`# Course\n${pdf}\nall of it`]);
	});
	it('are on their own after an empty line', () => {
		expect(bodies(`${pdf}\n\nBuy milk`)).toEqual([pdf, 'Buy milk']);
	});
});

describe('+tags', () => {
	it('collects tags and keeps them in the text', () => {
		const [item] = parseCapture('[] Call the bank +money +Urgent +money', today);
		expect(item.body).toBe('Call the bank +money +Urgent +money');
		expect(item.tags).toEqual(['money', 'urgent']);
	});
	it('ignores numbers, C++ and code', () => {
		expect(parseCapture('C++ is +1 harder `+notag`', today)[0].tags).toEqual([]);
		expect(tagsOf('# Doc +real\n```\n+inside\n```')).toEqual(['real']);
	});
});

it('a list in a list keeps its shape', () => {
	expect(parseCapture('- a\n  - b\n- c', today)[0].body).toBe('- a\n  - b\n- c');
	expect(parseCapture('Trip\n  - a\n    - b\n  - c', today)[0].body).toBe('Trip\n- a\n  - b\n- c');
	expect(parseCapture('a\0b', today)[0].body).toBe('ab');
});

describe('a pasted document', () => {
	const bodies = (t: string) => parseCapture(t, '2026-12-25').map((i) => i.body);
	it('stays one note', () => {
		const md =
			'# Two Sum\n\nLook for the other half.\n\n## Code\n\n```js\nconst a = 1;\n\n# no heading\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\nDone in O(n).';
		expect(bodies(md)).toEqual([md]);
	});
	it('keeps its checklists', () => {
		const md = '# Plan\n\n## Week 1\n\n[x] read\n[ ] build\n\n## Week 2\n- go';
		expect(bodies(md)).toEqual([md]);
	});
	it('keeps a table without a title in one piece', () => {
		const md = '| a | b |\n|---|---|\n| 1 | 2 |';
		expect(bodies(md)).toEqual([md]);
	});
	it('ends at the next title, to-do or question', () => {
		expect(bodies('# A\n- x\n\n# B\n- y')).toEqual(['# A\n- x', '# B\n- y']);
		expect(bodies('# A\n- x\n\n[] do it\n? why')).toEqual(['# A\n- x', 'do it', 'why']);
		expect(bodies('# A\n- x\n\nBuy milk')).toEqual(['# A\n- x', 'Buy milk']);
	});
});

describe('wholeNote', () => {
	it('keeps a long pasted text as one note, whatever its lines look like', () => {
		const text = '[] one\r\n\r\n? two #flat-hunt @fri\n# Three +python';
		expect(wholeNote(text)).toEqual([
			{
				type: 'NOTE',
				body: '[] one\n\n? two #flat-hunt @fri\n# Three +python',
				project: null,
				day: undefined,
				steps: [],
				tags: ['python']
			}
		]);
		expect(wholeNote(' \n ')).toEqual([]);
	});
});

describe('the address of a video', () => {
	const bodies = (t: string) => parseCapture(t, today).map((i) => i.body);
	const a = 'https://youtu.be/dQw4w9WgXcQ';
	const b = 'https://vimeo.com/76979871';
	it('is one note with the words next to it', () => {
		expect(bodies(`${a}\nWatch it tonight`)).toEqual([`${a}\nWatch it tonight`]);
		expect(bodies(`Watch it tonight\n${a}`)).toEqual([`Watch it tonight\n${a}`]);
		expect(bodies(`[] Watch it\n${a}`)).toEqual([`Watch it ${a}`]);
		expect(bodies(`${a}\n\nBuy milk`)).toEqual([a, 'Buy milk']);
	});
	it('stays one note each in a list of them', () => {
		expect(bodies(`${a}\n${b}`)).toEqual([a, b]);
		expect(bodies(`First\n${a}\n${b}`)).toEqual([`First\n${a}`, b]);
	});
	it('is not any other link', () => {
		expect(bodies('https://example.com\nBuy milk')).toEqual(['https://example.com', 'Buy milk']);
	});
});
