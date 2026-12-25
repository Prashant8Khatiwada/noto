import { APP_URL } from '$app/env/private';
import type { Week } from '#lib/server/repositories/look-back.js';
import { spanLabel } from '#lib/utils/day.js';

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
		`${inviter} shared the project “${project}” with you on Sketchroad.`,
		url ? `Open it: ${url}` : 'Find it under Shared with me in Sketchroad.'
	].join('\n\n');
	const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
<p>${esc(inviter)} shared the project <strong>${esc(project)}</strong> with you on Sketchroad.</p>
${url ? `<p><a href="${esc(url)}" style="background:#2563eb;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none">Open it</a></p>` : '<p>Find it under Shared with me.</p>'}
</body></html>`;
	return { subject, text, html };
}

/** A link to choose a new password. */
export function resetEmail(url: string) {
	const subject = 'Choose a new password for Sketchroad';
	const why =
		'It works once, for an hour. If you didn’t ask for this, you can ignore it: your password stays as it is.';
	const text = ['Somebody, hopefully you, asked for a new password for Sketchroad.', url, why].join(
		'\n\n'
	);
	const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
<p>Somebody, hopefully you, asked for a new password for Sketchroad.</p>
<p style="margin:24px 0"><a href="${esc(url)}" style="background:#2563eb;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none">Choose a new password</a></p>
<p style="color:#6b7280;font-size:13px">${esc(why)}</p>
</body></html>`;
	return { subject, text, html };
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The look back at a week: what moved, in the same few parts as its page. */
export function weekEmail(w: Week, name: string | null) {
	const url = APP_URL ? `${APP_URL}/today/week?to=${w.to}` : '';
	const cut = (list: string[], total: number) =>
		total > list.length ? [...list, `and ${total - list.length} more`] : list;
	const parts: [string, string[]][] = [
		[
			'Your roads',
			w.roads.map(
				(r) =>
					`${r.title}: ${r.reached ? `${count(r.reached, 'stop')} reached` : count(r.steps, 'step')}${
						r.next ? `. Next: ${r.next}` : '. You got there!'
					}`
			)
		],
		[
			'Done',
			cut(
				w.done.slice(0, 12).map((i) => i.title),
				w.counts.done
			)
		],
		[
			'Found out',
			cut(
				w.answered.slice(0, 8).map((i) => (i.answer ? `${i.title} ${i.answer}` : i.title)),
				w.counts.answered
			)
		],
		['Decided', w.decided.map((d) => d.title)],
		['Still waiting for an answer', w.waiting ? [w.waiting.title] : []]
	];
	const shown = parts.filter(([, lines]) => lines.length);
	const subject = `Your week: ${weekSummary(w)}`;
	const hello = `Good morning${name ? `, ${name}` : ''}. This was ${spanLabel(w.from, w.to)}.`;
	const why = 'You get this because the look back at the week is on in Settings → Reminders.';
	const text = [
		hello,
		'',
		...shown.flatMap(([title, lines]) => [title, ...lines.map((l) => `  • ${l}`), '']),
		url && `Look back: ${url}`,
		why
	].join('\n');
	const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
<p style="margin:0">${esc(hello)}</p>
${shown
	.map(
		([title, lines]) =>
			`<h2 style="font-size:14px;margin:20px 0 8px;color:#111827">${esc(title)}</h2><ul style="padding-left:4px;list-style:none;margin:0">${lines
				.map((l) => `<li style="margin:0 0 6px">• ${esc(l)}</li>`)
				.join('')}</ul>`
	)
	.join('')}
${url ? `<p style="margin:24px 0"><a href="${esc(url)}" style="background:#2563eb;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none">Look back at it</a></p>` : ''}
<p style="color:#9ca3af;font-size:12px;margin-top:24px">${esc(why)}</p>
</body></html>`;
	return { subject, text, html };
}

/** "9 things done, 2 stops reached" */
export function weekSummary({ counts: c }: Pick<Week, 'counts'>) {
	const parts = [
		c.done && `${count(c.done, 'thing')} done`,
		c.stops && `${count(c.stops, 'stop')} reached`,
		c.answered && `${count(c.answered, 'question')} answered`,
		c.decided && `${count(c.decided, 'decision')} made`
	].filter(Boolean);
	return parts.slice(0, 2).join(', ') || 'a quiet one';
}
