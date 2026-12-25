// Connecting ChatGPT, Claude and other assistants to an account: who may ask, and for what.

export const SCOPES = {
	read: 'See your projects, roadmaps, to-dos and questions',
	write: 'Add projects, roadmaps, to-dos, questions and notes, and tick off what’s done'
} as const;
export type Scope = keyof typeof SCOPES;
export const allScopes = Object.keys(SCOPES) as Scope[];

/** Asked for as one line, as OAuth does. Others (like offline_access) are passed over. */
export function readScopes(value: string | null | undefined): Scope[] {
	const asked = (value ?? '').split(/\s+/).filter(Boolean);
	const known = allScopes.filter((s) => asked.includes(s));
	return known.length ? known : allScopes;
}

// The only places a sign-in goes back to. Anyone can register an app and call it "Claude";
// nobody else gets an answer at these addresses.
const HOMES: { app: string; at: RegExp }[] = [
	{ app: 'Claude', at: /^https:\/\/claude\.(ai|com)\/api\/mcp\/auth_callback$/ },
	{
		app: 'ChatGPT',
		at: /^https:\/\/chatgpt\.com\/(connector_platform_oauth_redirect|connector\/oauth\/[\w-]+)$/
	}
];
/** A program on the person's own computer, such as Claude Code. */
export const LOCAL_APP = 'An app on your computer';
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?(\/[\w./-]*)?$/;

/** Which app a sign-in goes back to; null if it may not. */
export function appAt(redirectUri: string): string | null {
	return (
		HOMES.find((h) => h.at.test(redirectUri))?.app ?? (LOCAL.test(redirectUri) ? LOCAL_APP : null)
	);
}

/** The same address as registered. A program on your computer may pick another port each time. */
export function sameRedirect(registered: string, asked: string) {
	if (registered === asked) return true;
	const portless = (u: string) =>
		u.replace(/^(http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])):\d+/, '$1');
	return LOCAL.test(registered) && LOCAL.test(asked) && portless(registered) === portless(asked);
}
