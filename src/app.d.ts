// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		interface Locals {
			isAdmin: boolean;
			role: 'owner' | 'companion' | null;
		}
	}
}

export {};
