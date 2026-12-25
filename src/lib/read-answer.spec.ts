import { expect, it } from 'vitest';
import { EXAMPLE_ANSWER, MAX_LINES, promptToCopy, readAnswer } from './conversations.js';

// Answers as chat apps really give them: nearly the JSON that was asked for.

const good = JSON.stringify(EXAMPLE_ANSWER, null, 2);
const same = (text: string) => {
	expect(text).not.toBe(good);
	expect(readAnswer(text)?.draft).toEqual(EXAMPLE_ANSWER);
};

it('reads the example the prompt gives', () => {
	expect(readAnswer(good)).toEqual({ draft: EXAMPLE_ANSWER, repaired: false, cutOff: false });
	expect(promptToCopy('roadmap', '', '2026-12-25', 'x')).toContain(good);
});
it('curly quotes', () => same(good.replace(/(?<!\\)"((?:\\.|[^"\\])*)"/g, '“$1”')));
it('quotes inside a text that nobody escaped', () => same(good.replaceAll('\\"', '"')));
it('real line breaks inside a text', () => same(good.replaceAll('\\n', '\n')));
it('commas too many', () => same(good.replace(/(\]|\}|")(\n\s*[\]}])/g, '$1,$2')));
it('commas left out', () => same(good.replace(/([}"\]]),\n/g, '$1\n')));
it('comments', () => same(good.replace('"lines": [', '"lines": [ // the plan\n /* all of it */')));
it('names without quotes', () => same(good.replace(/"(\w+)":/g, '$1:')));
it('hidden characters', () => same(`\ufeff${good.replaceAll('  ', '\u00a0 ')}`));
it('something in brackets before it, and after', () =>
	same(`Here [as asked] {ok}:\n\`\`\`json\n${good}\n\`\`\`\nDone! [1]`));

it('an end that is missing: keeps what is there, and says so', () => {
	const read = readAnswer(good.slice(0, good.indexOf('# Shoes') + 7));
	expect(read?.cutOff).toBe(true);
	expect(read?.draft.lines).toHaveLength(3);
	expect(read?.draft.lines[0]).toEqual(EXAMPLE_ANSWER.lines[0]);
});

it('other names for the same things', () => {
	const text = JSON.stringify({
		roadmap: {
			name: 'Learn Go',
			next_step: 'Install it',
			stages: [
				{ phase: 'Week 1', title: 'Basics', tasks: [{ title: 'Tour of Go' }, '- Write a CLI'] },
				{ type: 'task', title: 'Ship', due_date: '2027-02-01T00:00:00Z', steps: null }
			],
			open_questions: ['Which editor?'],
			notes: [{ title: 'Links', content: 'https://go.dev' }]
		}
	});
	expect(readAnswer(text)?.draft).toEqual({
		title: 'Learn Go',
		description: '',
		nextStep: 'Install it',
		lines: [
			{ type: 'TODO', text: 'Week 1: Basics', day: '', steps: ['Tour of Go', 'Write a CLI'] },
			{ type: 'TODO', text: 'Ship', day: '2027-02-01', steps: [] },
			{ type: 'LOOP', text: 'Which editor?', day: '', steps: [] },
			{ type: 'NOTE', text: '# Links\nhttps://go.dev', day: '', steps: [] }
		]
	});
});

it('only the lines', () => {
	expect(readAnswer(JSON.stringify(EXAMPLE_ANSWER.lines))?.draft.lines).toEqual(
		EXAMPLE_ANSWER.lines
	);
});

it('a list in plain text', () => {
	const md =
		'# Learn Go\n\n## Week 1: Basics\n- [ ] Tour of Go\n- **Write** a CLI\n\n## Open questions\n1. Which editor?';
	expect(readAnswer(md)?.draft).toEqual({
		title: 'Learn Go',
		description: '',
		nextStep: '',
		lines: [
			{ type: 'TODO', text: 'Week 1: Basics', day: '', steps: ['Tour of Go', 'Write a CLI'] },
			{ type: 'LOOP', text: 'Which editor?', day: '', steps: [] }
		]
	});
});

it('never throws, wherever it is cut, and stays quick', () => {
	const broken = good.replaceAll('\\"', '"');
	const from = performance.now();
	for (let i = 0; i < broken.length; i += 3)
		for (const t of [broken.slice(0, i), broken.slice(i), '{'.repeat(i), '["'.repeat(i)])
			readAnswer(t);
	const long = `{"lines":[${'{"text":"a "b" c",},'.repeat(5000)}`;
	expect(readAnswer(long)?.draft.lines).toHaveLength(MAX_LINES);
	readAnswer('{"a":'.repeat(30_000));
	readAnswer('"'.repeat(100_000));
	expect(performance.now() - from).toBeLessThan(3000);
});
