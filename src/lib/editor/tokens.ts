// #project, @date and +tag in a line, and how they look while writing and reading.
export const TOKEN = /(^|\s)(#[a-z0-9][a-z0-9-]*|@[a-z0-9]+|\+[a-z][a-z0-9-]*)/gi;
export const tokenClass = {
	'#': 'tok tok-project',
	'@': 'tok tok-date',
	'+': 'tok tok-tag'
} as const;
