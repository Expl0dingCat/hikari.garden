import js from '@eslint/js';
import ts from 'typescript-eslint';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import svelteConfig from './svelte.config.js';

export default ts.config(
	{
		ignores: [
			'build/',
			'.svelte-kit/',
			'node_modules/',
			'data/',
			'static/'
		]
	},
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node }
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: { parser: ts.parser, svelteConfig }
		}
	},
	{
		rules: {
			'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
			'no-console': ['warn', { allow: ['warn', 'error'] }],
			'no-empty': ['error', { allowEmptyCatch: true }],
			// Pre-existing debt, downgraded until the Phase 1 engine refactor
			// tackles them file by file — new code should not add more.
			'@typescript-eslint/no-explicit-any': 'warn',
			'svelte/require-each-key': 'warn',
			'svelte/prefer-svelte-reactivity': 'warn',
			'svelte/no-at-html-tags': 'warn',
			'svelte/no-navigation-without-resolve': 'off'
		}
	},
	{
		// The debug helper is the sanctioned console.log call site; setup.mjs is a CLI wizard
		files: ['src/lib/debug.ts', 'setup.mjs'],
		rules: { 'no-console': 'off' }
	}
);
