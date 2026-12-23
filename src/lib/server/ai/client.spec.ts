import { transformJSONSchema } from '@anthropic-ai/sdk/lib/transform-json-schema';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { jsonSchema } from './client.js';

describe('schemas sent to Claude', () => {
	it('carry no list limits, which the API refuses', () => {
		const schema = jsonSchema(z.object({ lines: z.array(z.string()).min(1).max(3) }));
		const lines = (s: Record<string, unknown>) =>
			(s.properties as { lines: Record<string, unknown> }).lines;
		expect(lines(schema)).toHaveProperty('maxItems');
		expect(lines(transformJSONSchema(schema))).not.toHaveProperty('maxItems');
	});
});
