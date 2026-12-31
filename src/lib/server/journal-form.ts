import { z } from 'zod';
import { answersSchema } from '#lib/journal.js';
import { jsonField } from '#lib/utils/json.js';

const written = z.object({
	answers: answersSchema,
	photoId: z.union([z.literal('').transform(() => null), z.uuid()])
});

/** What JournalWriter sends, or what's wrong with it. */
export async function readPage(request: Request) {
	const form = Object.fromEntries(await request.formData());
	const parsed = written.safeParse({ ...form, answers: jsonField(form.answers) });
	if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
	if (!parsed.data.answers.length && !parsed.data.photoId)
		return { error: 'Answer at least one question first' };
	return { page: parsed.data };
}
