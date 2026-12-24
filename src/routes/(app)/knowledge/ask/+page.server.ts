import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { MAX_QUESTION } from '#lib/chat.js';
import { requireUser } from '#lib/server/guard.js';
import { aiStatus } from '#lib/server/repositories/ai-settings.js';
import { deleteChat, getChat, listChats } from '#lib/server/repositories/chats.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const id = z.uuid().safeParse(url.searchParams.get('c')).data;
	const [chats, chat, ai] = await Promise.all([
		listChats(user.id),
		id ? getChat(user.id, id) : null,
		aiStatus(user.id)
	]);
	return {
		chats,
		chat,
		provider: ai?.provider ?? null,
		// a question carried over from the search box; it waits for the user to send it
		question: (url.searchParams.get('q') ?? '').slice(0, MAX_QUESTION)
	};
};

export const actions = {
	delete: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = z.uuid().safeParse((await request.formData()).get('id'));
		if (!id.success || !(await deleteChat(user.id, id.data)))
			return fail(404, { chatError: 'Chat not found' });
		redirect(303, '/knowledge/ask');
	}
} satisfies Actions;
