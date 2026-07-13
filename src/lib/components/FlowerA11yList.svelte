<script lang="ts">
	import type { JournalEntry } from '$lib/types.js';

	let {
		entries,
		monthLabel,
		onSelect
	}: {
		entries: JournalEntry[];
		monthLabel: string;
		onSelect: (entry: JournalEntry) => void;
	} = $props();

	function plantedDate(dateStr: string): string {
		const d = new Date(dateStr + 'T00:00:00');
		return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
	}

	function excerpt(entry: JournalEntry): string {
		if (entry.title) return entry.title;
		const raw = entry.text.replace(/[#*_~`>[\]]/g, '').trim();
		const firstWords = raw.split(/\s+/).slice(0, 8).join(' ');
		return firstWords || 'a quiet entry';
	}
</script>

<a class="skip-link" href="#flower-a11y-list">explore flowers with your keyboard</a>

<nav id="flower-a11y-list" class="sr-only" aria-label="flowers in {monthLabel}">
	<ul>
		{#each entries as entry (entry.id)}
			<li>
				<button type="button" onclick={() => onSelect(entry)}>
					{entry.flowerName}, planted {plantedDate(entry.date)}: {excerpt(entry)}
				</button>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}

	.skip-link {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		clip-path: inset(50%);
		white-space: nowrap;
		border: 0;
	}

	.skip-link:focus-visible,
	.skip-link:focus {
		position: fixed;
		top: 12px;
		left: 12px;
		z-index: 100;
		width: auto;
		height: auto;
		padding: 8px 14px;
		margin: 0;
		overflow: visible;
		clip: auto;
		clip-path: none;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.7);
		color: rgba(255, 255, 255, 0.9);
		font-size: 13px;
		letter-spacing: 0.4px;
		text-decoration: none;
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
	}
</style>
