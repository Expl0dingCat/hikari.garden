<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		variant?: 'primary' | 'soft' | 'ghost';
		size?: 'sm' | 'md';
		disabled?: boolean;
		onclick?: (e: MouseEvent) => void;
		type?: 'button' | 'submit' | 'reset';
		ariaLabel?: string;
		children: Snippet;
	}

	let {
		variant = 'soft',
		size = 'md',
		disabled = false,
		onclick,
		type = 'button',
		ariaLabel,
		children
	}: Props = $props();
</script>

<button
	class="btn {variant} {size}"
	{type}
	{disabled}
	{onclick}
	aria-label={ariaLabel}
>
	{@render children()}
</button>

<style>
	.btn {
		font-family: inherit;
		border: 1px solid transparent;
		border-radius: 10px;
		cursor: inherit;
		letter-spacing: 0.5px;
		transition: background 0.2s, border-color 0.2s, color 0.2s;
	}

	.md {
		font-size: 13px;
		padding: 10px 20px;
	}
	.sm {
		font-size: 12px;
		padding: 6px 14px;
	}

	.primary {
		background: var(--ui-accent);
		color: #fff;
	}
	.primary:hover:not(:disabled) {
		background: var(--ui-accent-hover);
	}

	.soft {
		background: var(--ui-input);
		border-color: var(--ui-input-border);
		color: var(--ui-text-soft);
	}
	.soft:hover:not(:disabled) {
		border-color: var(--ui-input-focus);
		color: var(--ui-text);
	}

	.ghost {
		background: transparent;
		color: var(--ui-cancel);
	}
	.ghost:hover:not(:disabled) {
		background: var(--ui-cancel-hover);
		color: var(--ui-text-soft);
	}

	.btn:disabled {
		opacity: 0.4;
	}

	.btn:focus-visible {
		outline: 1px solid var(--ui-input-focus);
		outline-offset: 2px;
	}
</style>
