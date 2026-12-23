import Anthropic from '@anthropic-ai/sdk';
import { transformJSONSchema } from '@anthropic-ai/sdk/lib/transform-json-schema';
import OpenAI from 'openai';
import { ApiError as GeminiApiError, GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type { AiProvider } from '#lib/server/generated/prisma/client.js';

export type AiConfig = { provider: AiProvider; model: string; key: string };

/** A failure worth showing to the user as-is. */
export class AiError extends Error {}

const TIMEOUT_MS = 60_000;
const CHAT_TIMEOUT_MS = 180_000;

// Claude models that take server-side refusal fallbacks and the effort setting
const CLAUDE_FALLBACK_MODELS = new Set([
	'claude-fable-5-2',
	'claude-fable-5-1',
	'claude-opus-5-6',
	'claude-opus-5-5',
	'claude-opus-5',
	'claude-sonnet-5-6',
	'claude-sonnet-5-5'
]);
const takesEffort = (model: string) => /^claude-(opus|sonnet|haiku|fable)-5/.test(model);

/** Exported for tests. Turns a zod schema into the plain JSON schema the providers accept. */
export function jsonSchema(schema: z.ZodType) {
	const out: Record<string, unknown> = { ...z.toJSONSchema(schema, { target: 'draft-7' }) };
	delete out.$schema;
	return out;
}

function friendly(e: unknown): AiError {
	if (e instanceof AiError) return e;
	let status: number | undefined;
	if (e instanceof Anthropic.APIError) status = e.status as number | undefined;
	else if (e instanceof OpenAI.APIError) status = e.status as number | undefined;
	else if (e instanceof GeminiApiError) status = e.status;
	if (status === 401 || status === 403) return new AiError('The provider rejected this API key.');
	if (status === 404) return new AiError('The provider does not know this model. Check its name.');
	if (status === 429)
		return new AiError('Rate limited or out of credits at the provider. Try later.');
	if (status === 400)
		return new AiError('The provider refused the request (400). Check the model.');
	if (typeof status === 'number')
		return new AiError(`The provider had an error (${status}). Try again.`);
	if (e instanceof Error && /timed? ?out|abort/i.test(e.message)) {
		return new AiError('The provider took too long to answer. Try again.');
	}
	return new AiError('Could not reach the provider. Check your connection.');
}

async function rawJson(
	cfg: AiConfig,
	req: {
		system: string;
		prompt: string;
		schema: Record<string, unknown>;
		maxTokens: number;
		timeoutMs: number;
	}
): Promise<string> {
	if (cfg.provider === 'ANTHROPIC') {
		const client = new Anthropic({ apiKey: cfg.key, maxRetries: 1, timeout: req.timeoutMs });
		const fallback = CLAUDE_FALLBACK_MODELS.has(cfg.model);
		const res = await client.beta.messages.create({
			model: cfg.model,
			max_tokens: req.maxTokens,
			system: req.system,
			messages: [{ role: 'user', content: req.prompt }],
			output_config: {
				// the API refuses limits like maxItems; this moves them into descriptions
				format: { type: 'json_schema', schema: transformJSONSchema(req.schema) },
				// short, well-defined tasks: low effort is plenty
				...(takesEffort(cfg.model) && { effort: 'low' as const })
			},
			// if a model declines on safety grounds, let the API retry on a fallback model
			...(fallback && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const })
		});
		if (res.stop_reason === 'refusal') throw new AiError('The model declined to answer this.');
		if (res.stop_reason === 'max_tokens')
			throw new AiError('The answer was cut off. Try something shorter.');
		if ((res.stop_reason as string) === 'schema_enforcement_failed')
			throw new AiError('The model answered in an unexpected format. Try again.');
		const text = res.content.find((b) => b.type === 'text');
		if (!text || text.type !== 'text') throw new AiError('The model returned no answer.');
		return text.text;
	}

	if (cfg.provider === 'OPENAI') {
		const client = new OpenAI({ apiKey: cfg.key, maxRetries: 1, timeout: req.timeoutMs });
		const res = await client.chat.completions.create({
			model: cfg.model,
			max_completion_tokens: req.maxTokens,
			messages: [
				{ role: 'system', content: req.system },
				{ role: 'user', content: req.prompt }
			],
			response_format: {
				type: 'json_schema',
				json_schema: { name: 'result', schema: req.schema, strict: true }
			}
		});
		const msg = res.choices[0]?.message;
		if (msg?.refusal) throw new AiError('The model declined to answer this.');
		if (!msg?.content) throw new AiError('The model returned no answer.');
		return msg.content;
	}

	const ai = new GoogleGenAI({ apiKey: cfg.key });
	const res = await ai.models.generateContent({
		model: cfg.model,
		contents: req.prompt,
		config: {
			systemInstruction: req.system,
			responseMimeType: 'application/json',
			responseJsonSchema: req.schema,
			maxOutputTokens: req.maxTokens,
			abortSignal: AbortSignal.timeout(req.timeoutMs)
		}
	});
	if (!res.text) throw new AiError('The model returned no answer.');
	return res.text;
}

/**
 * Asks the user's model for JSON matching `schema`, and validates the answer.
 * Never saves anything: callers show the result for the user to confirm.
 */
export async function generateJson<T extends z.ZodType>(
	cfg: AiConfig,
	req: { system: string; prompt: string; schema: T; maxTokens?: number; timeoutMs?: number }
): Promise<z.infer<T>> {
	let text: string;
	try {
		text = await rawJson(cfg, {
			system: req.system,
			prompt: req.prompt,
			schema: jsonSchema(req.schema),
			maxTokens: req.maxTokens ?? 4000,
			timeoutMs: req.timeoutMs ?? TIMEOUT_MS
		});
	} catch (e) {
		throw friendly(e);
	}
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new AiError('The model answered in an unexpected format. Try again.');
	}
	const parsed = req.schema.safeParse(data);
	if (!parsed.success) throw new AiError('The model answered in an unexpected format. Try again.');
	return parsed.data;
}

export type Turn = { role: 'user' | 'assistant'; text: string };

async function* rawStream(
	cfg: AiConfig,
	req: { system: string; turns: Turn[]; maxTokens: number; signal: AbortSignal }
): AsyncGenerator<string> {
	const { signal } = req;
	if (cfg.provider === 'ANTHROPIC') {
		const client = new Anthropic({ apiKey: cfg.key, maxRetries: 1, timeout: CHAT_TIMEOUT_MS });
		const stream = client.beta.messages.stream(
			{
				model: cfg.model,
				max_tokens: req.maxTokens,
				system: req.system,
				messages: req.turns.map((t) => ({ role: t.role, content: t.text })),
				...(takesEffort(cfg.model) && { output_config: { effort: 'low' as const } }),
				...(CLAUDE_FALLBACK_MODELS.has(cfg.model) && {
					betas: ['server-side-fallback-2026-07-01'],
					fallbacks: 'default' as const
				})
			},
			{ signal }
		);
		for await (const e of stream) {
			if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') yield e.delta.text;
		}
		const { stop_reason } = await stream.finalMessage();
		if (stop_reason === 'refusal') throw new AiError('The model declined to answer this.');
		if (stop_reason === 'max_tokens') throw new AiError('The answer got too long and was cut off.');
		return;
	}

	if (cfg.provider === 'OPENAI') {
		const client = new OpenAI({ apiKey: cfg.key, maxRetries: 1, timeout: CHAT_TIMEOUT_MS });
		const stream = await client.chat.completions.create(
			{
				model: cfg.model,
				max_completion_tokens: req.maxTokens,
				messages: [
					{ role: 'system', content: req.system },
					...req.turns.map((t) => ({ role: t.role, content: t.text }))
				],
				stream: true
			},
			{ signal }
		);
		for await (const chunk of stream) {
			const choice = chunk.choices[0];
			if (choice?.delta?.content) yield choice.delta.content;
			if (choice?.finish_reason === 'length')
				throw new AiError('The answer got too long and was cut off.');
			if (choice?.finish_reason === 'content_filter')
				throw new AiError('The model declined to answer this.');
		}
		return;
	}

	const ai = new GoogleGenAI({ apiKey: cfg.key });
	const stream = await ai.models.generateContentStream({
		model: cfg.model,
		contents: req.turns.map((t) => ({
			role: t.role === 'user' ? 'user' : 'model',
			parts: [{ text: t.text }]
		})),
		config: {
			systemInstruction: req.system,
			maxOutputTokens: req.maxTokens,
			abortSignal: AbortSignal.any([signal, AbortSignal.timeout(CHAT_TIMEOUT_MS)])
		}
	});
	for await (const chunk of stream) if (chunk.text) yield chunk.text;
}

/** The model's answer to a chat, piece by piece. Throws AiError, also half way. */
export async function* streamText(
	cfg: AiConfig,
	req: { system: string; turns: Turn[]; maxTokens?: number; signal: AbortSignal }
): AsyncGenerator<string> {
	let any = false;
	try {
		for await (const part of rawStream(cfg, { ...req, maxTokens: req.maxTokens ?? 16_000 })) {
			any = true;
			yield part;
		}
	} catch (e) {
		throw friendly(e);
	}
	if (!any) throw new AiError('The model returned no answer.');
}

/** The models this key can use (also proves the key works). */
export async function listModels(cfg: Omit<AiConfig, 'model'>): Promise<string[]> {
	try {
		if (cfg.provider === 'ANTHROPIC') {
			const client = new Anthropic({ apiKey: cfg.key, maxRetries: 1, timeout: 20_000 });
			const page = await client.models.list({ limit: 100 });
			return page.data.map((m) => m.id);
		}
		if (cfg.provider === 'OPENAI') {
			const client = new OpenAI({ apiKey: cfg.key, maxRetries: 1, timeout: 20_000 });
			const page = await client.models.list();
			return page.data
				.map((m) => m.id)
				.filter((id) => /^(gpt|o\d|chatgpt)/.test(id))
				.sort();
		}
		const ai = new GoogleGenAI({ apiKey: cfg.key });
		const pager = await ai.models.list({ config: { pageSize: 100 } });
		return pager.page
			.filter((m) => m.supportedActions?.includes('generateContent'))
			.map((m) => (m.name ?? '').replace(/^models\//, ''))
			.filter(Boolean);
	} catch (e) {
		throw friendly(e);
	}
}
