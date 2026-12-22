import { db } from '#lib/server/db/client.js';

export const MAX_SAVED = 20;

export function listSavedSearches(userId: string) {
	return db.savedSearch.findMany({
		where: { userId },
		orderBy: { createdAt: 'asc' },
		select: { id: true, name: true, query: true }
	});
}

export async function saveSearch(userId: string, name: string, query: string) {
	if ((await db.savedSearch.count({ where: { userId } })) >= MAX_SAVED) return false;
	await db.savedSearch.create({ data: { userId, name, query } });
	return true;
}

export async function deleteSavedSearch(userId: string, id: string) {
	const { count } = await db.savedSearch.deleteMany({ where: { id, userId } });
	return count > 0;
}
