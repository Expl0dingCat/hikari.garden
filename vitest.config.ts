import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'url';

// Standalone config for server/generation unit tests — no SvelteKit plugin
// needed; the two virtual modules tests touch are aliased to mocks.
export default defineConfig({
	resolve: {
		alias: {
			$lib: fileURLToPath(new URL('./src/lib', import.meta.url)),
			'$env/dynamic/private': fileURLToPath(new URL('./tests/mocks/env-private.ts', import.meta.url))
		}
	},
	test: {
		environment: 'node',
		include: ['tests/**/*.test.ts']
	}
});
