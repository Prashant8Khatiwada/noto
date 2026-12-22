import { APP_URL } from '$app/env/private';

const esc = (s: string) =>
	s.replace(
		/[&<>"']/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
	);

/** "Ann shared a project with you" */
export function inviteEmail(inviter: string, project: string) {
	const url = APP_URL ? `${APP_URL}/shared` : '';
	const subject = `${inviter} shared “${project}” with you`;
	const text = [
		`${inviter} shared the project “${project}” with you on Noto.`,
		url ? `Open it: ${url}` : 'Find it under Shared with me in Noto.'
	].join('\n\n');
	const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
<p>${esc(inviter)} shared the project <strong>${esc(project)}</strong> with you on Noto.</p>
${url ? `<p><a href="${esc(url)}" style="background:#2563eb;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none">Open it</a></p>` : '<p>Find it under Shared with me.</p>'}
</body></html>`;
	return { subject, text, html };
}
