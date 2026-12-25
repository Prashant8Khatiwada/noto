// What a project or roadmap is about. One, or none: '' is always fine, and nobody is
// asked for it. Stored as the id, so a name here can be changed any time.
import { z } from 'zod';

export const CATEGORIES = [
	{ id: 'learning', label: 'Learning', word: 'learning' },
	{ id: 'making', label: 'Building & making', word: 'building and making' },
	{ id: 'work', label: 'Work & career', word: 'work and career' },
	{ id: 'health', label: 'Health & sport', word: 'health and sport' },
	{ id: 'travel', label: 'Travel', word: 'travel' },
	{ id: 'home', label: 'Home & money', word: 'home and money' },
	{ id: 'art', label: 'Art & writing', word: 'art and writing' },
	{ id: 'life', label: 'Everyday life', word: 'everyday life' }
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const categoryOf = (id: string | null | undefined) => CATEGORIES.find((c) => c.id === id);
export const categoryLabel = (id: string | null | undefined) => categoryOf(id)?.label ?? '';
/** From an address, a file or an old page: a category there is, or none. */
export const readCategory = (id: unknown): CategoryId | '' =>
	categoryOf(typeof id === 'string' ? id : '')?.id ?? '';
/** In a form: left out means "leave it as it is". */
export const categorySchema = z
	.string()
	.refine((v) => !v || !!categoryOf(v), { message: 'Unknown category' })
	.optional();
/** For a Picker. */
export const categoryOptions = [
	{ value: '', label: 'No category' },
	...CATEGORIES.map((c) => ({ value: c.id, label: c.label }))
];
/** Those some of these have, for a filter over one's own. */
export const categoriesIn = (rows: { category: string }[]) =>
	CATEGORIES.flatMap((c) => {
		const count = rows.filter((r) => r.category === c.id).length;
		return count ? [{ ...c, count }] : [];
	});
