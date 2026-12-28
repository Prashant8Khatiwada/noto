import { describe, expect, it } from 'vitest';
import {
	answerIn,
	isChat,
	looksLikeConversation,
	MAX_LINES,
	promptToCopy,
	readAnswer,
	saveConversationSchema,
	toDraft
} from './conversations.js';

const line = { type: 'TODO' as const, text: 'Build it', day: '', steps: [] as string[] };
const answer = { title: 'Lab', description: '', nextStep: '', lines: [line] };

describe('conversations', () => {
	it('reads an answer with a code fence and a sentence around it', () => {
		const text = `Here you go:\n\`\`\`json\n${JSON.stringify(answer, null, 2)}\n\`\`\`\nAnything else?`;
		expect(readAnswer(text)).toEqual({ draft: answer, repaired: false, cutOff: false });
	});

	it('says so when there is nothing to read', () => {
		expect(readAnswer('Sure! Here are your tasks')).toBeNull();
		expect(readAnswer('{"lines": "none"}')).toBeNull();
		expect(readAnswer('{ not json }')).toBeNull();
		expect(readAnswer('')).toBeNull();
	});

	it('drops empty lines and bad days, and keeps steps on to-dos only', () => {
		const d = toDraft({
			...answer,
			lines: [
				{ ...line, text: ' Ship\n it ', day: '2027-02-30', steps: [' one ', ''] },
				{ type: 'LOOP', text: 'Which stack', day: '2027-01-06', steps: ['x'] },
				{ type: 'NOTE', text: '# Title\n- point', day: '2027-01-06', steps: [] },
				{ ...line, text: '  ' }
			]
		});
		expect(d.lines).toEqual([
			{ type: 'TODO', text: 'Ship it', day: '', steps: ['one'] },
			{ type: 'LOOP', text: 'Which stack', day: '2027-01-06', steps: [] },
			{ type: 'NOTE', text: '# Title\n- point', day: '', steps: [] }
		]);
	});

	it('leaves room for the original conversation in one capture', () => {
		const d = toDraft({ ...answer, lines: Array.from({ length: 150 }, () => line) });
		expect(d.lines).toHaveLength(MAX_LINES);
	});

	it('puts the custom request and the conversation in the prompt to copy', () => {
		const p = promptToCopy('custom', 'List the risks', '2026-12-23', 'Hello there');
		expect(p).toContain('Task: List the risks');
		expect(p).toContain('<conversation>\nHello there\n</conversation>');
	});

	it('needs at least one line to save', () => {
		const save = { target: 'new', draft: { ...answer, lines: [] }, conversation: '' };
		expect(saveConversationSchema.safeParse(save).success).toBe(false);
	});
});

describe('looksLikeConversation', () => {
	it('knows a chat from a note', () => {
		const chat = 'You said:\nhow do I start?\nChatGPT said:\n' + 'With week one. '.repeat(20);
		expect(looksLikeConversation(chat)).toBe(true);
		expect(isChat(chat)).toBe(true);
		expect(looksLikeConversation('word '.repeat(400))).toBe(true);
		expect(isChat('word '.repeat(400))).toBe(false);
		expect(looksLikeConversation('Called the bank: they need a form')).toBe(false);
		expect(looksLikeConversation('- rice\n- tea\n- soap')).toBe(false);
	});

	it('is not fooled by code in a chat', () => {
		expect(answerIn('You: why does this fail?\nconst a = { lines: [1] }')).toBeNull();
		expect(answerIn('Notes on { lines: }\nand so on')).toBeNull();
	});

	it('knows an answer to our own prompt', () => {
		const answer = { title: 'A', description: '', nextStep: '', lines: [line] };
		expect(looksLikeConversation(JSON.stringify(answer))).toBe(true);
	});
});
