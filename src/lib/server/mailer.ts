import { EMAIL_FROM, RESEND_API_KEY } from '$app/env/private';

// Sends email over Resend's HTTP API with plain fetch (no extra package).
// Without RESEND_API_KEY and EMAIL_FROM nothing is sent: emailReady() is false.

export type Email = { to: string; subject: string; text: string; html: string };

export const emailReady = () => !!(RESEND_API_KEY && EMAIL_FROM);

export async function sendEmail(
	email: Email
): Promise<{ ok: true } | { ok: false; error: string }> {
	if (!emailReady()) return { ok: false, error: 'Email is not set up on this server.' };
	try {
		const res = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: {
				authorization: `Bearer ${RESEND_API_KEY}`,
				'content-type': 'application/json'
			},
			body: JSON.stringify({ from: EMAIL_FROM, ...email }),
			signal: AbortSignal.timeout(10_000)
		});
		if (!res.ok) return { ok: false, error: `The email service said ${res.status}.` };
		return { ok: true };
	} catch {
		return { ok: false, error: 'Could not reach the email service.' };
	}
}
