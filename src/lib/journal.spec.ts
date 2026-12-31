import { describe, expect, it } from 'vitest';
import {
	answersSchema,
	articleOf,
	asksFor,
	askOf,
	asText,
	FREE,
	canDraw,
	otherAsk,
	pictureIn,
	plain,
	proven,
	sayings,
	SLOTS,
	wordsOf
} from './journal.js';

const long =
	'I read the first two chapters and then wrote a small program that sorts my own photos by day';
describe('the journal', () => {
	it('asks one question for each place, and others at the next stop', () => {
		for (let i = 0; i < 9; i++) expect(asksFor(i)).toHaveLength(SLOTS.length);
		expect(asksFor(0)[1]).not.toBe(asksFor(1)[1]);
		const first = asksFor(0)[0];
		expect(otherAsk(first.id)).not.toBe(first);
		expect(otherAsk(otherAsk(otherAsk(first.id).id).id)).toBe(first);
	});
	it('has an id of its own for every question', () => {
		const ids = SLOTS.flatMap((s) => s.asks.map((a) => a.id));
		expect(new Set(ids).size).toBe(ids.length);
	});
	it('makes a page of the answers, in order', () => {
		const a = articleOf(
			[
				{ ask: 'name-day', text: 'Small\nsteps' },
				{ ask: 'hard-harder', text: 'Loops' },
				{ ask: 'start-why', text: 'To begin' },
				{ ask: 'say-self', text: 'Just start' }
			],
			'Python'
		);
		expect(a).toEqual({
			title: 'Small steps',
			parts: [
				{ ask: 'start-why', heading: '', text: 'To begin' },
				{ ask: 'hard-harder', heading: askOf('hard-harder')!.heading, text: 'Loops' }
			],
			quote: 'Just start'
		});
		expect(wordsOf(a)).toBe('Small steps\n\nTo begin\n\nThe hard part\nLoops\n\n“Just start”');
		expect(sayings(a).map((s) => s.id)).toEqual(['quote', 'start-why', 'hard-harder', 'title']);
		expect(articleOf([], 'Python').title).toBe('Python');
	});
	it('refuses unknown questions and two answers for one place', () => {
		const ok = (v: unknown) => answersSchema.safeParse(v).success;
		expect(ok([{ ask: 'start-why', text: 'a' }])).toBe(true);
		expect(ok([{ ask: 'toString', text: 'a' }])).toBe(false);
		expect(
			ok([
				{ ask: 'start-why', text: 'a' },
				{ ask: 'start-before', text: 'b' }
			])
		).toBe(false);
	});
	it('gives points for something said, not for filling it in', () => {
		const two = (text: string) => [
			{ ask: 'did-what', text },
			{ ask: 'hard-harder', text: 'Not much' }
		];
		expect(proven(two(long), false)).toBe(true);
		expect(proven(two('good '.repeat(50)), false)).toBe(false);
		expect(proven([{ ask: 'did-what', text: long }], false)).toBe(false);
		expect(proven([{ ask: 'did-what', text: 'We got to the top!' }], true)).toBe(true);
		expect(proven([], true)).toBe(false);
		expect(
			proven(
				two('今天我学会了怎么写一个小程序，然后我把所有的照片按照日期重新整理好了，非常开心'),
				false
			)
		).toBe(true);
	});
	it('can be written freely, with a title and nothing else', () => {
		const id = '9958c6a2-17eb-4cd4-a053-5631e8cc7548';
		const text = `# Day one\n![me](/files/${id})\n${long}\n> Just **start**\n\`\`\`js\nlet a\n\`\`\`\n- [x] a list`;
		const free = [
			{ ask: 'name-chapter', text: 'Hello' },
			{ ask: FREE, text }
		];
		expect(answersSchema.safeParse(free).success).toBe(true);
		expect(answersSchema.safeParse([...free, { ask: 'did-what', text: 'and this' }]).success).toBe(
			false
		);
		const page = articleOf(free, 'Python');
		expect(page).toMatchObject({ title: 'Hello', parts: [{ ask: FREE, text }] });
		expect(sayings(page).map((s) => [s.id, s.text])).toEqual([
			['quote', 'Just start'],
			['free-0', long],
			['free-1', 'a list'],
			['title', 'Hello']
		]);
		expect(pictureIn(text)).toBe(id);
		expect(proven([{ ask: FREE, text }], false)).toBe(true);
		expect(
			proven([{ ask: FREE, text: `![a b c d e f g h i j k l m n o p](/files/${id})` }], true)
		).toBe(false);
	});
	it('takes the answers along to the free page', () => {
		const page = articleOf(
			[
				{ ask: 'start-why', text: 'To begin' },
				{ ask: 'hard-harder', text: 'Loops' },
				{ ask: 'say-self', text: 'Go' }
			],
			''
		);
		expect(asText(page)).toBe('To begin\n## The hard part\nLoops\n> Go');
	});
	it('knows which words the handwriting can draw', () => {
		expect(canDraw('Café, 3 días! नमस्ते 🎉')).toBe(true);
		expect(canDraw('Hello 你好')).toBe(false);
		expect(canDraw('Привет')).toBe(false);
	});
	it('cuts a long answer at a sentence', () => {
		const text = `${'This is a sentence. '.repeat(40)}`;
		const [s] = sayings(articleOf([{ ask: 'did-what', text }], 'x'));
		expect(s.text.length).toBeLessThanOrEqual(420);
		expect(s.text.endsWith('sentence.')).toBe(true);
		expect(plain('**a** [b](https://c.example) ![d](/files/x)')).toBe('a b');
	});
});
