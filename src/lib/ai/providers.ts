// Shared with the browser: labels and model suggestions for Settings → AI.
export const AI_PROVIDERS = ['ANTHROPIC', 'OPENAI', 'GEMINI'] as const;
export type AiProviderName = (typeof AI_PROVIDERS)[number];

export const providerInfo: Record<
	AiProviderName,
	{ label: string; keyHint: string; keyUrl: string; suggested: string[] }
> = {
	ANTHROPIC: {
		label: 'Anthropic (Claude)',
		keyHint: 'Starts with sk-ant-',
		keyUrl: 'https://platform.claude.com/settings/keys',
		suggested: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5']
	},
	OPENAI: {
		label: 'OpenAI',
		keyHint: 'Starts with sk-',
		keyUrl: 'https://platform.openai.com/api-keys',
		suggested: []
	},
	GEMINI: {
		label: 'Google Gemini',
		keyHint: 'From Google AI Studio',
		keyUrl: 'https://aistudio.google.com/apikey',
		suggested: []
	}
};
