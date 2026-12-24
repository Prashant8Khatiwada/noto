/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument -- reads whatever JSON the app sends */
// A stand-in for the AI providers, so the chat can be tested without a key.
//   node tests/smoke/fake-ai.mjs 5198
// Run the app with ANTHROPIC_BASE_URL=http://localhost:5198 (and
// OPENAI_BASE_URL=http://localhost:5198/v1, GOOGLE_GEMINI_BASE_URL=http://localhost:5198).
// The question decides the answer: "slow", "refuse", "badkey", "cutoff". GET /last
// gives the last request.
import { createServer } from 'node:http';

let last = null;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

createServer((req, res) => void reply(req, res)).listen(Number(process.argv[2] ?? 5198), () =>
	console.log('fake AI ready')
);

/** @type {(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<unknown>} */
async function reply(req, res) {
	if (req.url === '/last') return res.end(JSON.stringify(last));
	let raw = '';
	for await (const c of req) raw += c;
	const body = JSON.parse(raw || '{}');
	last = { url: req.url, body };
	const turns = body.messages ?? body.contents;
	const content = turns.at(-1).content ?? turns.at(-1).parts[0].text;
	const asked = (typeof content === 'string' ? content : content[0].text).split('</data>').at(-1);
	if (asked.includes('badkey')) {
		res.writeHead(401, { 'content-type': 'application/json' });
		return res.end('{"type":"error","error":{"type":"authentication_error","message":"no"}}');
	}
	// asked for JSON, all at once: steps
	if (body.output_config?.format) {
		res.writeHead(200, { 'content-type': 'application/json' });
		return res.end(
			JSON.stringify({
				id: 'msg_1',
				type: 'message',
				role: 'assistant',
				model: body.model,
				content: [
					{
						type: 'text',
						text: JSON.stringify({
							steps: content.includes('no time')
								? ['Block ten minutes tomorrow']
								: [
										'Write down one question',
										'Boots',
										'Ask one friend',
										' ',
										'Look it up',
										'A fifth'
									]
						})
					}
				],
				stop_reason: 'end_turn',
				stop_sequence: null,
				usage: { input_tokens: 1, output_tokens: 1 }
			})
		);
	}
	const slow = asked.includes('slow');
	const words = slow
		? Array.from({ length: 200 }, (_, i) => `word${i} `)
		: asked.includes('refuse')
			? []
			: ['The deposit is ', '**two months** ', '[n', '1]. ', 'Not this [n99].', '\n\n- one\n- two'];
	const stop = asked.includes('refuse')
		? 'refusal'
		: asked.includes('cutoff')
			? 'max_tokens'
			: 'end_turn';
	res.writeHead(200, { 'content-type': 'text/event-stream' });
	const sse = (type, data) =>
		res.write(`${type ? `event: ${type}\n` : ''}data: ${JSON.stringify(data)}\n\n`);
	const claude = req.url.startsWith('/v1/messages');
	if (claude) {
		sse('message_start', {
			type: 'message_start',
			message: {
				id: 'msg_1',
				type: 'message',
				role: 'assistant',
				model: body.model,
				content: [],
				stop_reason: null,
				stop_sequence: null,
				usage: { input_tokens: 1, output_tokens: 1 }
			}
		});
		sse('content_block_start', {
			type: 'content_block_start',
			index: 0,
			content_block: { type: 'text', text: '' }
		});
	}
	for (const w of words) {
		if (res.destroyed) return;
		if (claude)
			sse('content_block_delta', {
				type: 'content_block_delta',
				index: 0,
				delta: { type: 'text_delta', text: w }
			});
		else if (req.url.includes('/chat/completions'))
			sse('', {
				id: 'c',
				object: 'chat.completion.chunk',
				created: 1,
				model: body.model,
				choices: [{ index: 0, delta: { content: w }, finish_reason: null }]
			});
		else sse('', { candidates: [{ content: { role: 'model', parts: [{ text: w }] } }] });
		await wait(slow ? 60 : 15);
	}
	if (claude) {
		sse('content_block_stop', { type: 'content_block_stop', index: 0 });
		sse('message_delta', {
			type: 'message_delta',
			delta: { stop_reason: stop, stop_sequence: null },
			usage: { output_tokens: 9 }
		});
		sse('message_stop', { type: 'message_stop' });
	} else if (req.url.includes('/chat/completions')) res.write('data: [DONE]\n\n');
	res.end();
}
