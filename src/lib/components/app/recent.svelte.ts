// Projects and decisions you opened lately, kept in this browser only.
export type Recent = { href: string; label: string; kind: 'project' | 'decision' };

const KEY = 'noto:recent';
const MAX = 8;

function load(): Recent[] {
	if (typeof localStorage === 'undefined') return [];
	try {
		const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
		return Array.isArray(v) ? (v as Recent[]).slice(0, MAX) : [];
	} catch {
		return [];
	}
}

let items = $state<Recent[]>(load());

export const recent = {
	get items() {
		return items;
	},
	add(entry: Recent) {
		if (!entry.label) return;
		items = [entry, ...items.filter((r) => r.href !== entry.href)].slice(0, MAX);
		localStorage.setItem(KEY, JSON.stringify(items));
	},
	forget(href: string) {
		items = items.filter((r) => r.href !== href);
		localStorage.setItem(KEY, JSON.stringify(items));
	}
};
