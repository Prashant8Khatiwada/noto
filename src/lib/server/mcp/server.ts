import { z } from 'zod';
import type { Scope } from '#lib/connections.js';
import { ToolError, toolList, tools, type Who } from './tools.js';

// The Model Context Protocol, as much of it as six tools need: JSON-RPC in, JSON out,
// nothing remembered between requests. https://modelcontextprotocol.io/specification

export const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const INSTRUCTIONS =
	'Sketchroad keeps plans as hand-drawn roads: a project has a roadmap of stops with steps, plus to-dos, open questions and notes. After saving, give the user the url that comes back.';

const message = z.object({
	jsonrpc: z.literal('2.0'),
	id: z.union([z.string(), z.number()]).optional(),
	method: z.string(),
	params: z.record(z.string(), z.unknown()).optional()
});
type Id = string | number | null;

const problem = (id: Id, code: number, text: string) => ({
	jsonrpc: '2.0' as const,
	id,
	error: { code, message: text }
});

/** The scope a message needs that this connection doesn't have. */
export function missingScope(body: unknown, scopes: Scope[]): Scope | null {
	const m = message.safeParse(body);
	if (!m.success || m.data.method !== 'tools/call') return null;
	const name = m.data.params?.name;
	const scope = typeof name === 'string' && Object.hasOwn(tools, name) ? tools[name].scope : null;
	return scope && !scopes.includes(scope) ? scope : null;
}

/** Answers one message. Null: it was a notification, which gets none. */
export async function answer(body: unknown, who: Who) {
	const m = message.safeParse(body);
	if (!m.success) {
		// what an app answers to a question of ours; we never ask any
		if (body && typeof body === 'object' && ('result' in body || 'error' in body)) return null;
		return problem(null, -32600, 'Not a JSON-RPC 2.0 request');
	}
	const { id, method, params = {} } = m.data;
	if (id === undefined) return null;
	const result = (value: object) => ({ jsonrpc: '2.0' as const, id, result: value });

	switch (method) {
		case 'initialize':
			return result({
				protocolVersion: VERSIONS.find((v) => v === params.protocolVersion) ?? VERSIONS[0],
				capabilities: { tools: { listChanged: false } },
				serverInfo: {
					name: 'sketchroad',
					title: 'Sketchroad',
					version: '1.0.0',
					websiteUrl: who.origin,
					icons: [{ src: `${who.origin}/icon-512.png`, mimeType: 'image/png', sizes: ['512x512'] }]
				},
				instructions: INSTRUCTIONS
			});
		case 'ping':
			return result({});
		case 'tools/list':
			return result({ tools: toolList });
		case 'tools/call': {
			const { name } = params;
			if (typeof name !== 'string' || !Object.hasOwn(tools, name))
				return problem(id, -32602, 'Unknown tool');
			return result(await call(name, params.arguments ?? {}, who));
		}
		default:
			return problem(id, -32601, 'Method not found');
	}
}

async function call(name: string, args: unknown, who: Who) {
	const said = (text: string) => [{ type: 'text', text }];
	const wrong = (text: string) => ({ content: said(text), isError: true });
	const tool = tools[name];
	const input = tool.input.safeParse(args);
	if (!input.success)
		return wrong(
			input.error.issues
				.slice(0, 5)
				.map((i) => `${i.path.join('.') || name}: ${i.message}`)
				.join('\n')
		);
	try {
		const data = await tool.run(input.data as never, who);
		return { content: said(JSON.stringify(data)), structuredContent: data };
	} catch (e) {
		if (e instanceof ToolError) return wrong(e.message);
		throw e;
	}
}
