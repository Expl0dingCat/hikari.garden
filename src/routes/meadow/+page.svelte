<script lang="ts">
	import type { PageData } from './$types.js';
	import type { EntryAuthor, JournalEntry } from '$lib/types.js';
	import { findMoodWord } from '$lib/generation/MoodWords.js';
	import Chip from '$lib/components/ui/Chip.svelte';
	import MeadowCard from './MeadowCard.svelte';

	let { data }: { data: PageData } = $props();

	const CHUNK = 30;
	const MONTHS = [
		'january', 'february', 'march', 'april', 'may', 'june',
		'july', 'august', 'september', 'october', 'november', 'december'
	];

	let query = $state('');
	let searchResults = $state<JournalEntry[] | null>(null);
	let selectedTags = $state<string[]>([]);
	let selectedMoods = $state<string[]>([]);
	let selectedAuthor = $state<EntryAuthor | null>(null);
	let visibleCount = $state(CHUNK);
	let sentinel = $state<HTMLElement | null>(null);
	let searchSeq = 0;

	// debounced search — 250ms, 2+ chars
	$effect(() => {
		const q = query.trim();
		const mySeq = ++searchSeq;
		if (q.length < 2) {
			searchResults = null;
			return;
		}
		const timer = setTimeout(async () => {
			try {
				const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
				if (!res.ok) throw new Error('search failed');
				const body = await res.json();
				if (mySeq === searchSeq) searchResults = body.results ?? [];
			} catch {
				if (mySeq === searchSeq) searchResults = [];
			}
		}, 250);
		return () => clearTimeout(timer);
	});

	let topTags = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const entry of data.entries) {
			for (const tag of entry.tags ?? []) {
				counts.set(tag, (counts.get(tag) ?? 0) + 1);
			}
		}
		return [...counts.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 12)
			.map(([tag]) => tag);
	});

	let topMoods = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const entry of data.entries) {
			for (const word of entry.moodWords ?? []) {
				counts.set(word, (counts.get(word) ?? 0) + 1);
			}
		}
		return [...counts.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, 12)
			.map(([word]) => ({ word, hue: findMoodWord(word)?.hue }));
	});

	let hasBothAuthors = $derived(
		data.entries.some((e) => e.author === 'owner') &&
			data.entries.some((e) => e.author === 'companion')
	);

	let filtered = $derived.by(() => {
		const base = searchResults ?? data.entries;
		return base.filter((entry) => {
			if (selectedAuthor && entry.author !== selectedAuthor) return false;
			if (selectedTags.length > 0 && !selectedTags.some((t) => entry.tags?.includes(t))) {
				return false;
			}
			if (
				selectedMoods.length > 0 &&
				!selectedMoods.some((m) => entry.moodWords?.includes(m))
			) {
				return false;
			}
			return true;
		});
	});

	// rewind the window whenever the reading list changes
	$effect(() => {
		void filtered;
		visibleCount = CHUNK;
	});

	// gentle infinite scroll — load 30 more when the sentinel drifts into view
	$effect(() => {
		if (!sentinel) return;
		const observer = new IntersectionObserver(
			(observed) => {
				if (observed.some((o) => o.isIntersecting)) {
					visibleCount += CHUNK;
				}
			},
			{ rootMargin: '400px' }
		);
		observer.observe(sentinel);
		return () => observer.disconnect();
	});

	function monthLabel(date: string): string {
		const [y, m] = date.split('-');
		return `${MONTHS[Number(m) - 1]} ${y}`;
	}

	// group adjacent entries by month — preserves search rank order
	let groups = $derived.by(() => {
		const visible = filtered.slice(0, visibleCount);
		const out: { label: string; entries: JournalEntry[] }[] = [];
		for (const entry of visible) {
			const label = monthLabel(entry.date);
			const last = out[out.length - 1];
			if (last && last.label === label) {
				last.entries.push(entry);
			} else {
				out.push({ label, entries: [entry] });
			}
		}
		return out;
	});

	function toggleTag(tag: string) {
		selectedTags = selectedTags.includes(tag)
			? selectedTags.filter((t) => t !== tag)
			: [...selectedTags, tag];
	}

	function toggleMood(word: string) {
		selectedMoods = selectedMoods.includes(word)
			? selectedMoods.filter((m) => m !== word)
			: [...selectedMoods, word];
	}

	function toggleAuthor(author: EntryAuthor) {
		selectedAuthor = selectedAuthor === author ? null : author;
	}
</script>

<svelte:head>
	<title>the meadow · hikari.garden</title>
</svelte:head>

<div class="meadow">
	<header class="meadow-header">
		<div class="header-inner">
			<div class="header-row">
				<a class="back" href="/">← garden</a>
				<h1>the meadow</h1>
			</div>
			<input
				class="search"
				type="search"
				placeholder="search the meadow…"
				aria-label="search entries"
				bind:value={query}
			/>
			{#if topTags.length > 0}
				<div class="chips" role="group" aria-label="filter by tag">
					{#each topTags as tag (tag)}
						<Chip selected={selectedTags.includes(tag)} onclick={() => toggleTag(tag)}>
							{tag}
						</Chip>
					{/each}
				</div>
			{/if}
			{#if topMoods.length > 0}
				<div class="chips" role="group" aria-label="filter by mood">
					{#each topMoods as mood (mood.word)}
						<Chip
							selected={selectedMoods.includes(mood.word)}
							hue={mood.hue}
							onclick={() => toggleMood(mood.word)}
						>
							{mood.word}
						</Chip>
					{/each}
				</div>
			{/if}
			{#if hasBothAuthors}
				<div class="chips" role="group" aria-label="filter by author">
					<Chip selected={selectedAuthor === 'owner'} onclick={() => toggleAuthor('owner')}>
						gardener
					</Chip>
					<Chip
						selected={selectedAuthor === 'companion'}
						onclick={() => toggleAuthor('companion')}
					>
						companion
					</Chip>
				</div>
			{/if}
		</div>
	</header>

	<main class="meadow-body">
		{#if data.entries.length === 0}
			<p class="empty">the meadow is quiet — nothing planted yet</p>
		{:else if filtered.length === 0}
			<p class="empty">nothing found in the meadow for that</p>
		{:else}
			{#each groups as group (group.entries[0].id)}
				<section class="month">
					<h2 class="month-label"><span>{group.label}</span></h2>
					<div class="cards">
						{#each group.entries as entry (entry.id)}
							<MeadowCard {entry} kinds={data.attachmentKinds[entry.id] ?? []} />
						{/each}
					</div>
				</section>
			{/each}
			{#if visibleCount < filtered.length}
				<div class="sentinel" bind:this={sentinel} aria-hidden="true"></div>
			{/if}
		{/if}
	</main>
</div>

<style>
	.meadow {
		min-height: 100vh;
		color: var(--ui-text);
	}

	.meadow-header {
		position: sticky;
		top: 0;
		z-index: 10;
		background: var(--ui-bar-bg);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border-bottom: 1px solid var(--ui-divider);
	}

	.header-inner {
		max-width: 720px;
		margin: 0 auto;
		padding: 16px 20px 14px;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.header-row {
		display: flex;
		align-items: baseline;
		gap: 14px;
	}

	.back {
		font-size: 12px;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
		text-decoration: none;
		transition: color 0.2s;
	}

	.back:hover {
		color: var(--ui-text);
	}

	h1 {
		margin: 0;
		font-size: 18px;
		font-weight: 300;
		letter-spacing: 2px;
	}

	.search {
		font-family: inherit;
		font-size: 14px;
		padding: 9px 14px;
		border: 1px solid var(--ui-input-border);
		border-radius: 10px;
		background: var(--ui-input);
		color: var(--ui-text);
		outline: none;
		transition: border-color 0.2s;
	}

	.search::placeholder {
		color: var(--ui-text-muted);
	}

	.search:focus {
		border-color: var(--ui-input-focus);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.meadow-body {
		max-width: 720px;
		margin: 0 auto;
		padding: 24px 20px 80px;
	}

	.empty {
		margin: 60px 0;
		text-align: center;
		font-size: 14px;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
	}

	.month {
		margin-bottom: 28px;
	}

	.month-label {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 0 0 14px;
		font-size: 12px;
		font-weight: 400;
		letter-spacing: 2px;
		color: var(--ui-text-muted);
	}

	.month-label::after {
		content: '';
		flex: 1;
		height: 1px;
		background: var(--ui-divider);
	}

	.cards {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.sentinel {
		height: 1px;
	}

	@media (max-width: 480px) {
		.header-inner {
			padding: 12px 14px 12px;
		}

		.meadow-body {
			padding: 18px 14px 80px;
		}
	}
</style>
