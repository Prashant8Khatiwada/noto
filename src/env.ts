import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'PostgreSQL connection string'
	},
	ENCRYPTION_KEY: {
		description:
			'32 random bytes, base64 (openssl rand -base64 32). Encrypts users’ AI keys. Optional: AI settings are off without it.',
		schema: (value) => value || undefined
	}
});
