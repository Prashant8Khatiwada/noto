import { describe, expect, it } from 'vitest';
import {
	asAsked,
	lockOf,
	newQuestion,
	passed,
	questionSchema,
	quizPrompt,
	readMade,
	tidyQuiz
} from './quiz.js';

const pick = newQuestion('PICK', {
	ask: 'What rises?',
	options: ['Salt', 'Yeast'],
	right: 1,
	answer: 'Gas.'
});
const open = newQuestion('OPEN', { ask: 'Why rest it?', answer: 'Time.' });

describe('a quiz', () => {
	it('keeps the right answer marked when empty ones are dropped', () => {
		const [q] = tidyQuiz([{ ...pick, options: ['', 'Salt', ' ', 'Yeast '], right: 3 }]);
		expect(q.options).toEqual(['Salt', 'Yeast']);
		expect(q.right).toBe(1);
		expect(tidyQuiz([newQuestion('PICK'), newQuestion('OPEN')])).toEqual([]);
	});
	it('says what is missing', () => {
		const says = (q: typeof pick) => questionSchema.safeParse(q).error?.issues[0].message;
		expect(says({ ...pick, right: -1 })).toContain('Mark the right answer');
		expect(says({ ...pick, options: ['Salt'], right: 0 })).toContain('at least two');
		expect(says(pick)).toBeUndefined();
	});
	it('gives no answer away before its time', () => {
		expect(asAsked(pick, {})).toMatchObject({ right: null, answer: null, got: false });
		expect(asAsked(open, {}).answer).toBeNull();
		expect(asAsked(open, { [open.id]: { said: 'So', got: false } }).answer).toBe('Time.');
		expect(asAsked(pick, { [pick.id]: { got: true } })).toMatchObject({ right: 1, answer: 'Gas.' });
	});
	it('is passed with all of it, and an empty one never', () => {
		expect(passed([pick, open], { [pick.id]: { got: true } })).toBe(false);
		expect(passed([pick], { [pick.id]: { got: true } })).toBe(true);
		expect(passed([], {})).toBe(false);
	});
	it('locks only what comes after', () => {
		const stages = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
		const quiz = { nodeId: 'b', must: true, count: 1, got: 0, passed: false, points: 0 };
		expect(lockOf(stages, stages[1], [quiz])).toBeUndefined();
		expect(lockOf(stages, stages[2], [quiz])?.id).toBe('b');
		expect(lockOf(stages, stages[2], [{ ...quiz, must: false }])).toBeUndefined();
		expect(lockOf(stages, stages[2], [{ ...quiz, passed: true }])).toBeUndefined();
	});
});

describe('questions from a chat', () => {
	const right = (text: string) =>
		readMade(text).made.map(({ question: q }) => q.options[q.right] ?? null);
	it('reads what the prompt asks for, whatever stands around it', () => {
		const { made } = readMade(
			'Sure [here]:\n```json\n{"questions":[{"stop":2,"ask":"What rises?","options":["Yeast","Salt"],"right":"Yeast","answer":"Gas."},{"stop":3,"ask":"Why?","options":[],"right":"","answer":"Time."}]}\n```\nWant more?'
		);
		expect(made.map((m) => [m.stop, m.question.kind])).toEqual([
			[2, 'PICK'],
			[3, 'OPEN']
		]);
		expect(made[0].question.options[made[0].question.right]).toBe('Yeast');
	});
	it('understands a letter, a labelled option and other names', () => {
		expect(
			right('[{"question":"Q","choices":["A) Salt","B) Yeast"],"correct_answer":"B"}]')
		).toEqual(['B) Yeast']);
		expect(right('[{"question":"Q","options":["A) Salt","B) Yeast"],"answer":"Yeast"}]')).toEqual([
			'B) Yeast'
		]);
		expect(
			right(
				'{"stops":[{"stop":1,"questions":[{"ask":"Q","options":{"a":"Salt","b":"Yeast"},"right":"b"}]}]}'
			)
		).toEqual(['Yeast']);
	});
	it('leaves it open when the right one is not clear, and finds nothing in plain talk', () => {
		expect(right('[{"ask":"Q","options":["Salt","Yeast"],"right":"Flour"}]')).toEqual([null]);
		expect(readMade('I cannot do that.').made).toEqual([]);
	});
	it('reads the example of its own prompt', () => {
		for (const mix of ['both', 'open'] as const) {
			const text = quizPrompt({
				road: 'Bread',
				stops: [{ number: 4, title: 'Dough', text: '' }],
				count: 3,
				mix
			});
			expect(readMade(text.slice(text.indexOf('```'))).made[0].stop).toBe(4);
		}
	});
});
