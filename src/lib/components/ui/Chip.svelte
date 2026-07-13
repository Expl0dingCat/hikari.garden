<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		selected?: boolean;
		hue?: number;
		onclick?: (e: MouseEvent) => void;
		disabled?: boolean;
		children: Snippet;
	}

	let { selected = false, hue, onclick, disabled = false, children }: Props = $props();

	let glowStyle = $derived(
		selected && hue !== undefined
			? `border-color: hsla(${hue}, 60%, 60%, 0.5); box-shadow: 0 0 10px hsla(${hue}, 70%, 60%, 0.3);`
			: ''
	);
</script>

<button
	type="button"
	class="chip"
	class:selected
	{disabled}
	{onclick}
	aria-pressed={selected}
	style={glowStyle}
>
	{@render children()}
</button>

<style>
	.chip {
		font-family: inherit;
		font-size: 12px;
		padding: 5px 12px;
		border: 1px solid var(--ui-input-border);
		border-radius: 999px;
		background: var(--ui-tag);
		color: var(--ui-tag-text);
		cursor: inherit;
		letter-spacing: 0.3px;
		transition: background 0.2s, border-color 0.2s, box-shadow 0.2s;
	}

	.chip:hover:not(:disabled) {
		border-color: var(--ui-input-focus);
	}

	.chip.selected {
		border-color: var(--ui-input-focus);
		box-shadow: 0 0 10px var(--ui-glow);
		color: var(--ui-text);
	}

	.chip:disabled {
		opacity: 0.4;
	}

	.chip:focus-visible {
		outline: 1px solid var(--ui-input-focus);
		outline-offset: 2px;
	}
</style>
