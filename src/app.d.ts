// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		interface Error {
			message: string;
			/** reference of a logged unexpected error */
			ref?: string;
		}
		// interface Locals {}
		interface Locals {
			user: { id: string; email: string; name: string | null } | null;
			sessionToken: string | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
