<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		label: string;
		hint?: string;
		children: Snippet;
	}

	let { label, hint, children }: Props = $props();
</script>

<label class="field">
	<span class="field-label">{label}</span>
	{@render children()}
	{#if hint}
		<span class="field-hint">{hint}</span>
	{/if}
</label>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: 6px;
		text-align: left;
	}

	.field-label {
		font-size: 12px;
		letter-spacing: 1px;
		color: var(--ui-text-soft);
	}

	.field-hint {
		font-size: 11px;
		color: var(--ui-text-muted);
	}
</style>
