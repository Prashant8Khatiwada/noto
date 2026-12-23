import { error, json } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { cite, MAX_MESSAGES, MAX_QUESTION, type ChatEvent, type Source } from '#lib/chat.js';
import { AiError } from '#lib/server/ai/client.js';
import { rateLimited } from '#lib/server/ai/endpoint.js';
import { answer } from '#lib/server/ai/features.js';
import { choosePassages, numbered } from '#lib/server/ai/passages.js';
import { aiConfig } from '#lib/server/repositories/ai-settings.js';
import { addToChat, getChat, passages } from '#lib/server/repositories/chats.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

const body = z.object({
	id: z.uuid().nullish(),
	text: z.string().trim().min(1).max(MAX_QUESTION),
	/** send the notes that fit along with the question */
	notes: z.boolean()
});

const refuse = (message: string, status = 400) => json({ message }, { status });

/** Answers a question in a chat, as it is written: one ChatEvent a line. */
export const POST: RequestHandler = async ({ request, locals, cookies }) => {
	const user = locals.user;
	if (!user) error(401, 'Not logged in');
	const cfg = await aiConfig(user.id);
	if (!cfg) return refuse('Set up AI in Settings first.');
	const parsed = body.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return refuse('Bad request');
	const { text, notes } = parsed.data;

	const chat = parsed.data.id ? await getChat(user.id, parsed.data.id) : null;
	if (parsed.data.id && !chat) return refuse('This chat is gone. Start a new one.', 404);
	if (chat && chat.messages.length >= MAX_MESSAGES)
		return refuse('This chat has got long. Start a new one.');
	const limited = await rateLimited(user.id);
	if (limited) return refuse(limited, 429);

	const id = chat?.id ?? randomUUID();
	const before = chat?.messages ?? [];
	let given: { text: string; sources: Source[] } | null = null;
	if (notes) {
		// "and when was that?" only makes sense with the question before it
		const last = before.findLast((m) => m.role === 'user')?.text ?? '';
		given = numbered(choosePassages(await passages(user.id), `${text}\n${last}`));
	}

	const stop = new AbortController();
	const encoder = new TextEncoder();
	const stream = new ReadableStream<Uint8Array>({
		async start(out) {
			const send = (e: ChatEvent) => {
				if (!stop.signal.aborted) out.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
			};
			let said = '';
			let failed: string | null = null;
			send({ t: 'start', id });
			try {
				const parts = answer(cfg, {
					before,
					question: text,
					notes: given?.text ?? null,
					today: userToday(cookies),
					signal: stop.signal
				});
				for await (const part of parts) {
					said += part;
					send({ t: 'text', v: part });
				}
			} catch (e) {
				if (!stop.signal.aborted) {
					failed = e instanceof AiError ? e.message : 'Something went wrong. Try again.';
					if (!(e instanceof AiError)) console.error('chat', e);
				}
			}
			// what was said is kept, also when it was stopped half way
			if (said.trim()) {
				const partial = stop.signal.aborted || !!failed;
				const message = {
					role: 'assistant' as const,
					...cite(said, given?.sources ?? []),
					...(partial && { partial })
				};
				try {
					await addToChat(user.id, id, [{ role: 'user', text }, message]);
					send({ t: 'done', message });
				} catch (e) {
					console.error('chat', e);
					failed ??= 'The answer could not be saved.';
				}
			}
			if (failed) send({ t: 'error', message: failed });
			if (!stop.signal.aborted) out.close();
		},
		cancel() {
			stop.abort();
		}
	});
	return new Response(stream, {
		headers: {
			'content-type': 'application/x-ndjson',
			'cache-control': 'no-store',
			'x-accel-buffering': 'no'
		}
	});
};
