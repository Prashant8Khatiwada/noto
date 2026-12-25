import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'PostgreSQL connection string'
	},
	ENCRYPTION_KEY: {
		description:
			'32 random bytes, base64 (openssl rand -base64 32). Encrypts users’ AI keys. Optional: AI settings are off without it.',
		schema: (value) => value || undefined
	},
	CRON_SECRET: {
		description:
			'Shared secret for POST /cron/digest (send it as "Authorization: Bearer …"). Optional: the digest check is off without it.',
		schema: (value) => value || undefined
	},
	RESEND_API_KEY: {
		description: 'API key for sending email through Resend. Optional: no email is sent without it.',
		schema: (value) => value || undefined
	},
	EMAIL_FROM: {
		description:
			'Sender for emails, e.g. "Sketchroad <hello@example.com>". Needed with RESEND_API_KEY.',
		schema: (value) => value || undefined
	},
	APP_URL: {
		description:
			'Public address of the app, for links in emails, e.g. https://sketchroad.example.com',
		schema: (value) => value || undefined
	}
});
