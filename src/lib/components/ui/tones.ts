// One color per kind/status, used everywhere so they're recognisable at a glance
const tones: Record<string, string> = {
	// thread kinds
	LEARNING: 'bg-sky-50 text-sky-700 ring-sky-600/20',
	PROJECT: 'bg-violet-50 text-violet-700 ring-violet-600/20',
	CAREER: 'bg-amber-50 text-amber-800 ring-amber-600/20',
	RESEARCH: 'bg-teal-50 text-teal-700 ring-teal-600/20',
	PERSONAL: 'bg-pink-50 text-pink-700 ring-pink-600/20',
	// entry kinds
	NOTE: 'bg-zinc-100 text-zinc-700 ring-zinc-500/20',
	DISCOVERY: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
	DECISION: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
	LINK: 'bg-sky-50 text-sky-700 ring-sky-600/20',
	// loop kinds
	QUESTION: 'bg-sky-50 text-sky-700 ring-sky-600/20',
	FOLLOW_UP: 'bg-amber-50 text-amber-800 ring-amber-600/20',
	TODO: 'bg-violet-50 text-violet-700 ring-violet-600/20',
	// statuses
	ACTIVE: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
	OPEN: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
	PAUSED: 'bg-amber-50 text-amber-800 ring-amber-600/20',
	ARCHIVED: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
	RESOLVED: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
	DROPPED: 'bg-zinc-100 text-zinc-500 ring-zinc-500/20',
	SUPERSEDED: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
	REVERSED: 'bg-red-50 text-red-700 ring-red-600/20',
	OVERDUE: 'bg-red-50 text-red-700 ring-red-600/20'
};

export const toneFor = (value: string) => tones[value] ?? tones.NOTE;

/** 'FOLLOW_UP' -> 'follow up' */
export const humanize = (value: string) => value.toLowerCase().replaceAll('_', ' ');
