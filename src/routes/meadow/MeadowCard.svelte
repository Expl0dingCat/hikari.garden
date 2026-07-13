<script lang="ts">
	import type { AttachmentKind, JournalEntry } from '$lib/types.js';
	import { findMoodWord } from '$lib/generation/MoodWords.js';
	import FlowerPreview from '$lib/components/FlowerPreview.svelte';

	interface Props {
		entry: JournalEntry;
		kinds: AttachmentKind[];
	}

	let { entry, kinds }: Props = $props();

	const MONTHS_SHORT = [
		'jan', 'feb', 'mar', 'apr', 'may', 'jun',
		'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
	];

	function formatDate(date: string): string {
		const [, m, d] = date.split('-');
		return `${MONTHS_SHORT[Number(m) - 1]} ${Number(d)}`;
	}

	function excerptOf(text: string): string {
		const stripped = text
			.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
			.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
			.replace(/[#*_`>~]/g, '')
			.replace(/\s+/g, ' ')
			.trim();
		return stripped.length > 200 ? `${stripped.slice(0, 200).trimEnd()}…` : stripped;
	}

	function moodStyle(word: string): string {
		const hue = findMoodWord(word)?.hue;
		if (hue === undefined) return '';
		return `background: hsla(${hue}, 60%, 60%, 0.12); border-color: hsla(${hue}, 50%, 55%, 0.35);`;
	}

	let excerpt = $derived(excerptOf(entry.text));
</script>

<a class="card" href={`/?flower=${entry.id}`}>
	<div class="thumb" aria-hidden="true">
		<FlowerPreview mood={entry.mood} flowerSeed={entry.flowerSeed} color={entry.color} />
	</div>
	<div class="body">
		<div class="top-line">
			<h3 class="title">{entry.title}</h3>
			{#if entry.isStarred}
				<span class="star" title="starred">✦</span>
			{/if}
			<span class="date">{formatDate(entry.date)}</span>
		</div>
		{#if excerpt}
			<p class="excerpt">{excerpt}</p>
		{/if}
		{#if entry.moodWords?.length}
			<div class="moods">
				{#each entry.moodWords as word (word)}
					<span class="mood" style={moodStyle(word)}>{word}</span>
				{/each}
			</div>
		{/if}
		<div class="traces">
			{#if entry.images?.length}
				<span class="trace" title="photos">📷</span>
			{/if}
			{#if entry.song}
				<span class="trace" title="a song">🎵</span>
			{/if}
			{#if kinds.includes('voice')}
				<span class="trace" title="a voice note">🎙️</span>
			{/if}
			{#if kinds.includes('doodle')}
				<span class="trace" title="a doodle">✏️</span>
			{/if}
			{#if kinds.includes('gratitude')}
				<span class="trace" title="small gratitudes">🌱</span>
			{/if}
			{#if entry.smells > 0}
				<span class="smells">{entry.smells} {entry.smells === 1 ? 'smell' : 'smells'}</span>
			{/if}
		</div>
	</div>
</a>

<style>
	.card {
		display: flex;
		align-items: flex-start;
		gap: 14px;
		padding: 14px;
		border: 1px solid var(--ui-card-border);
		border-radius: 14px;
		background: var(--ui-card);
		text-decoration: none;
		color: var(--ui-text);
		transition: border-color 0.2s, box-shadow 0.2s;
	}

	.card:hover {
		border-color: var(--ui-input-focus);
		box-shadow: 0 4px 18px var(--ui-shadow);
	}

	.card:focus-visible {
		outline: 1px solid var(--ui-input-focus);
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: no-preference) {
		.card {
			transition: border-color 0.2s, box-shadow 0.2s, transform 0.2s;
		}

		.card:hover {
			transform: translateY(-2px);
		}
	}

	.thumb {
		flex-shrink: 0;
		width: 72px;
		height: 72px;
		border-radius: 10px;
		background: var(--ui-flower-bg);
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
	}

	.thumb :global(canvas) {
		width: 64px;
		height: 64px;
	}

	.thumb :global(.name) {
		display: none;
	}

	.body {
		min-width: 0;
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.top-line {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}

	.title {
		margin: 0;
		font-size: 15px;
		font-weight: 500;
		letter-spacing: 0.3px;
		color: var(--ui-text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.star {
		color: hsl(45, 85%, 62%);
		font-size: 13px;
		flex-shrink: 0;
	}

	.date {
		margin-left: auto;
		flex-shrink: 0;
		font-size: 11px;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
	}

	.excerpt {
		margin: 0;
		font-size: 13px;
		line-height: 1.55;
		color: var(--ui-text-soft);
	}

	.moods {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.mood {
		font-size: 11px;
		padding: 2px 9px;
		border: 1px solid var(--ui-input-border);
		border-radius: 999px;
		background: var(--ui-tag);
		color: var(--ui-text-soft);
		letter-spacing: 0.3px;
	}

	.traces {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 16px;
	}

	.trace {
		font-size: 12px;
		opacity: 0.75;
	}

	.smells {
		font-size: 11px;
		color: var(--ui-text-muted);
		letter-spacing: 0.3px;
	}

	@media (max-width: 480px) {
		.card {
			gap: 10px;
			padding: 12px;
		}

		.thumb {
			width: 56px;
			height: 56px;
		}

		.thumb :global(canvas) {
			width: 48px;
			height: 48px;
		}
	}
</style>
