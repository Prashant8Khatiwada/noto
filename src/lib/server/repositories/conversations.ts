import { tagsOf } from '#lib/capture/parse.js';
import type { SaveConversation } from '#lib/conversations.js';
import { saveAttachment } from '#lib/server/repositories/attachments.js';
import { captureItems } from '#lib/server/repositories/items.js';
import { putOnRoad } from '#lib/server/repositories/roadmaps.js';
import { createThread, updateNextStep } from '#lib/server/repositories/thread.js';
import { db } from '#lib/server/db/client.js';
import type { Day } from '#lib/utils/day.js';

type Result = { ok: true; slug: string | null } | { ok: false; error: string };

/** Saves a checked draft: into a new project, an existing one, or no project. */
export async function saveConversation(
	userId: string,
	{ target, draft, category, road, conversation }: SaveConversation,
	today: Day
): Promise<Result> {
	if (target === 'new' && !draft.title) return { ok: false, error: 'Give the project a name' };
	const existing =
		target && target !== 'new'
			? await db.thread.findFirst({
					where: { id: target, userId },
					select: { id: true, slug: true }
				})
			: null;
	if (target && target !== 'new' && !existing) return { ok: false, error: 'Project not found' };

	const lines: Parameters<typeof captureItems>[1] = draft.lines.map((l) => ({
		type: l.type,
		body: l.text,
		project: null,
		// no day = someday, so an import doesn't crowd Today
		day: l.day || null,
		steps: l.steps,
		tags: tagsOf(l.text)
	}));

	// the file first: if there's no space for it, nothing else has been made yet
	if (conversation.trim()) {
		const file = new File([conversation], 'conversation.txt', { type: 'text/plain' });
		const saved = await saveAttachment(userId, file);
		if (!saved.ok) return saved;
		lines.push({
			type: 'NOTE',
			body: `# Original conversation\n[${saved.name}](/files/${saved.id})`,
			project: null,
			day: null,
			steps: [],
			tags: []
		});
	}

	let thread = existing;
	if (target === 'new') {
		thread = await createThread(userId, {
			title: draft.title,
			kind: 'PROJECT',
			category,
			description: draft.description || undefined
		});
		if (draft.nextStep) await updateNextStep(userId, thread.id, draft.nextStep);
	}
	const captured = await captureItems(userId, lines, today, thread?.id);
	if (!captured.ok) return captured;
	if (road && thread) {
		const stops = captured.ids.filter((_, i) => lines[i].type === 'TODO');
		const { id } = thread;
		if (!(await db.$transaction((tx) => putOnRoad(tx, userId, id, stops), { timeout: 20_000 })))
			return {
				ok: false,
				error: 'They’re in the project, but its roadmap has no room for that many stops.'
			};
	}
	return { ok: true, slug: thread?.slug ?? null };
}
