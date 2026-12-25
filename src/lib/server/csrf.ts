// A form on someone else's page can't be sent here in your name. SvelteKit has this check
// too, but it also refuses servers that rightly send no Origin: ChatGPT and Claude swapping a
// code for a token, or a scheduler calling /cron. So vite.config.ts turns that one off, and
// this one runs instead (hooks.server.ts).

/** These never look at cookies, so there is nobody's name to send them in. */
const NO_COOKIES = /^\/(mcp|api\/.*|cron\/.*|oauth\/(token|register|revoke))$/;

const FORMS = [
	'application/x-www-form-urlencoded',
	'multipart/form-data',
	'text/plain',
	'text/ping'
];

/** Pages with a secret in their address use the referrer policy same-origin, not no-referrer:
 * with that one, browsers send a form with the Origin "null", and it would be refused here. */
export function forged(request: Request, url: URL) {
	if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return false;
	if (NO_COOKIES.test(url.pathname)) return false;
	const type = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
	// anything else can't be sent from another page without asking this server first
	if (type && !FORMS.includes(type)) return false;
	return request.headers.get('origin') !== url.origin;
}
