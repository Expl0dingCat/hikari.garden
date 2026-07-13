<script lang="ts">
	import type { JournalEntry } from '$lib/types.js';

	let {
		entry,
		yearsAgo,
		onvisit,
		ondismiss
	}: {
		entry: JournalEntry;
		yearsAgo: number;
		onvisit: (id: string) => void;
		ondismiss: () => void;
	} = $props();

	const whenLabel = $derived(yearsAgo === 1 ? 'one year ago' : `${yearsAgo} years ago`);
	const excerpt = $derived(
		entry.text.length > 80 ? entry.text.slice(0, 80).trimEnd() + '…' : entry.text
	);
</script>

<div class="echo-card" role="note" aria-label="a memory from {whenLabel}">
	<button class="dismiss" onclick={ondismiss} aria-label="let this memory drift away">
		&times;
	</button>
	<span class="when">{whenLabel}</span>
	<span class="flower-name">{entry.flowerName}</span>
	{#if entry.title}
		<span class="title">{entry.title}</span>
	{/if}
	{#if excerpt}
		<p class="excerpt">{excerpt}</p>
	{/if}
	<button class="visit" onclick={() => onvisit(entry.id)}>visit</button>
</div>

<style>
	.echo-card {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 4px;
		max-width: 240px;
		padding: 14px 16px 12px;
		border-radius: 14px;
		background: var(--ui-flower-bg);
		border: 1px solid var(--ui-card-border);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		box-shadow: 0 8px 30px rgba(0, 0, 0, 0.2);
		color: var(--ui-text);
		font-size: 13px;
		line-height: 1.4;
	}

	.when {
		font-size: 11px;
		letter-spacing: 0.04em;
		color: var(--ui-text-muted);
	}

	.flower-name {
		font-size: 12px;
		color: var(--ui-tag-text);
	}

	.title {
		font-size: 14px;
		color: var(--ui-text);
	}

	.excerpt {
		margin: 2px 0 0;
		color: var(--ui-text-soft);
		font-size: 12px;
	}

	.visit {
		align-self: flex-start;
		margin-top: 6px;
		padding: 0;
		border: none;
		background: none;
		cursor: pointer;
		font-size: 12px;
		color: var(--ui-accent);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.visit:hover {
		color: var(--ui-accent-hover);
	}

	.dismiss {
		position: absolute;
		top: 6px;
		right: 8px;
		border: none;
		background: none;
		cursor: pointer;
		font-size: 15px;
		line-height: 1;
		color: var(--ui-text-muted);
		padding: 4px;
	}

	.dismiss:hover {
		color: var(--ui-text-soft);
	}
</style>
