// One color per kind/status, used everywhere so they are recognisable at a glance
const tones: Record<string, string> = {
	// project kinds
	LEARNING: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
	PROJECT: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
	CAREER: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
	RESEARCH: 'bg-teal-500/10 text-teal-700 dark:text-teal-300',
	PERSONAL: 'bg-pink-500/10 text-pink-700 dark:text-pink-300',
	// note kinds
	NOTE: 'bg-muted text-muted-foreground',
	DISCOVERY: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
	DECISION: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
	LINK: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
	// item types
	TODO: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
	LOOP: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
	FOLLOW_UP: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
	QUESTION: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
	// statuses
	ACTIVE: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
	OPEN: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
	PAUSED: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
	ARCHIVED: 'bg-muted text-muted-foreground',
	RESOLVED: 'bg-muted text-muted-foreground',
	DONE: 'bg-muted text-muted-foreground',
	DROPPED: 'bg-muted text-muted-foreground',
	SUPERSEDED: 'bg-muted text-muted-foreground',
	REVERSED: 'bg-destructive/10 text-destructive'
};

// Friendlier names for some stored values
const names: Record<string, string> = {
	TODO: 'to-do',
	LOOP: 'question',
	FOLLOW_UP: 'follow up',
	RESOLVED: 'done',
	OPEN: 'open',
	ALL: 'all'
};

export const toneFor = (value: string) => tones[value] ?? tones.NOTE;

/** 'FOLLOW_UP' -> 'follow up' */
/** Enum value as sentence-case words: SUPERSEDED → "Superseded" */
export const humanize = (value: string) => {
	const words = names[value] ?? value.toLowerCase().replaceAll('_', ' ');
	return words.charAt(0).toUpperCase() + words.slice(1);
};
