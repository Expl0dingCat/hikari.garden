<script lang="ts">
	import FlowerPreview from '$lib/components/FlowerPreview.svelte';
	import MoodRadar from './MoodRadar.svelte';
	import PetalYear from './PetalYear.svelte';
	import { AXES } from './observatory.js';
	import type { CloudWord } from './observatory.js';
	import type { PageData } from './$types.js';

	let { data }: { data: PageData } = $props();

	let hasEntries = $derived(data.radar.totalCount > 0);

	let maxWordCount = $derived(data.words.reduce((m, w) => Math.max(m, w.count), 1));
	let minWordCount = $derived(data.words.reduce((m, w) => Math.min(m, w.count), maxWordCount));

	function wordStyle(w: CloudWord): string {
		const spread = maxWordCount - minWordCount;
		const t = spread === 0 ? 0.5 : (w.count - minWordCount) / spread;
		const size = (0.85 + t * 1.15).toFixed(2);
		const color = w.hue === null ? 'var(--ui-tag-text)' : `hsl(${w.hue}, 55%, 58%)`;
		return `font-size: ${size}rem; color: ${color};`;
	}

	function fmtDate(date: string): string {
		return new Date(date + 'T00:00:00')
			.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
			.toLowerCase();
	}
</script>

<svelte:head>
	<title>the observatory · hikari.garden</title>
	<meta name="description" content="patterns of the heart — the shapes, seasons and songs of a small garden of feelings." />
</svelte:head>

<div class="observatory">
	<div class="content">
		<header class="page-head">
			<a class="back" href="/">← back to the garden</a>
			<h1>the observatory</h1>
			<p class="subtitle">patterns of the heart</p>
		</header>

		{#if !hasEntries}
			<p class="empty">the observatory is quiet — plant a first flower, and patterns will begin to appear.</p>
		{:else}
			<section class="card">
				<h2>the shape of you</h2>
				<p class="note">your five axes — every flower ever planted, with the last 30 days drifting over top.</p>
				<MoodRadar overall={data.radar.overall} recent={data.radar.recent} />
				<div class="radar-legend">
					<span class="rl"><span class="swatch solid"></span>all time · {data.radar.totalCount} flowers</span>
					{#if data.radar.recent}
						<span class="rl"><span class="swatch dashed"></span>last 30 days · {data.radar.recentCount}</span>
					{/if}
				</div>
			</section>

			<section class="card">
				<h2>a year of petals</h2>
				<p class="note">the last 365 days — each bloom colored by the feeling that led that day.</p>
				<PetalYear weeks={data.weeks} />
			</section>

			<section class="card">
				<h2>seasons of the heart</h2>
				<p class="note">a small weather report for each month you planted in.</p>
				<div class="seasons">
					{#each data.seasons as season (season.month)}
						<div class="season">
							<div class="season-head">
								<span class="season-month">{season.label}</span>
								<span class="season-count">{season.count} {season.count === 1 ? 'flower' : 'flowers'}</span>
							</div>
							<p class="season-report">{season.report}</p>
							<div class="season-bars">
								{#each AXES as axis (axis.key)}
									<div class="bar-row">
										<span class="bar-label">{axis.label}</span>
										<span class="bar-track">
											<span
												class="bar-fill"
												style="width: {(season.avg[axis.key] * 100).toFixed(0)}%; background: {axis.color}"
											></span>
										</span>
									</div>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</section>

			<section class="card">
				<h2>the words you reach for</h2>
				<p class="note">your most-planted mood words and tags, sized by how often you return to them.</p>
				{#if data.words.length === 0}
					<p class="soft-empty">no words pressed between the pages yet.</p>
				{:else}
					<div class="cloud">
						{#each data.words as w (w.word)}
							<span class="cloud-word" style={wordStyle(w)}>{w.word}<sup class="cloud-count">{w.count}</sup></span>
						{/each}
					</div>
				{/if}
			</section>

			<section class="card">
				<h2>the song shelf</h2>
				<p class="note">every song pressed into a flower, kept side by side.</p>
				{#if data.songs.length === 0}
					<p class="soft-empty">no songs on the shelf yet.</p>
				{:else}
					<div class="shelf">
						{#each data.songs as song (song.trackId)}
							<div class="song-card">
								<img class="song-art" src={song.albumArt} alt="" loading="lazy" />
								<div class="song-meta">
									<a class="song-title" href={song.spotifyUrl} target="_blank" rel="noopener noreferrer">
										{song.title}
									</a>
									<span class="song-artist">{song.artist}</span>
									<a class="flower-link" href="/?flower={song.flowerId}">
										<span class="thumb">
											<FlowerPreview mood={song.mood} flowerSeed={song.flowerSeed} color={song.color} />
										</span>
										{song.flowerName}
									</a>
								</div>
								{#if song.count > 1}
									<span class="song-count">×{song.count}</span>
								{/if}
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<section class="card">
				<h2>streaks &amp; milestones</h2>
				<p class="note">small numbers, gently kept.</p>
				<div class="tiles">
					<div class="tile">
						<span class="tile-value">{data.milestones.currentStreak}</span>
						<span class="tile-label">day{data.milestones.currentStreak === 1 ? '' : 's'} in a row, currently</span>
					</div>
					<div class="tile">
						<span class="tile-value">{data.milestones.longestStreak}</span>
						<span class="tile-label">longest streak</span>
					</div>
					<div class="tile">
						<span class="tile-value">{data.milestones.totalFlowers}</span>
						<span class="tile-label">flowers planted</span>
					</div>
					<div class="tile">
						<span class="tile-value">{data.milestones.totalWords.toLocaleString('en-US')}</span>
						<span class="tile-label">words written</span>
					</div>
					<div class="tile">
						<span class="tile-value tile-small">
							{data.milestones.firstFlowerDate ? fmtDate(data.milestones.firstFlowerDate) : '—'}
						</span>
						<span class="tile-label">first flower</span>
					</div>
					<div class="tile">
						{#if data.milestones.mostSmelled}
							<a class="tile-value tile-small tile-link" href="/?flower={data.milestones.mostSmelled.id}">
								{data.milestones.mostSmelled.flowerName}
							</a>
							<span class="tile-label">most smelled · {data.milestones.mostSmelled.smells}</span>
						{:else}
							<span class="tile-value tile-small">—</span>
							<span class="tile-label">most smelled</span>
						{/if}
					</div>
				</div>
			</section>
		{/if}
	</div>
</div>

<style>
	.observatory {
		position: fixed;
		inset: 0;
		overflow-y: auto;
		overflow-x: hidden;
	}

	.content {
		max-width: 60rem;
		margin: 0 auto;
		padding: 4rem 1.5rem 6rem;
	}

	/* ── header ── */
	.page-head {
		margin-bottom: 3.5rem;
	}

	.back {
		display: inline-block;
		margin-bottom: 1.5rem;
		font-size: 0.85rem;
		letter-spacing: 1px;
		color: var(--overlay-text);
		text-shadow: var(--overlay-text-shadow);
		text-decoration: none;
	}

	.back:hover {
		color: var(--overlay-arrow-hover);
	}

	h1 {
		font-size: 2.2rem;
		font-weight: 400;
		letter-spacing: 3px;
		color: var(--overlay-text);
		text-shadow: var(--overlay-text-shadow);
	}

	.subtitle {
		margin-top: 0.4rem;
		font-size: 0.95rem;
		letter-spacing: 2px;
		color: var(--overlay-empty);
	}

	.empty {
		font-size: 1rem;
		letter-spacing: 1px;
		color: var(--overlay-empty);
	}

	/* ── sections ── */
	.card {
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		border-radius: 18px;
		box-shadow: var(--ui-shadow);
		padding: 2rem 2.25rem;
		margin-bottom: 2.5rem;
		opacity: 0;
		animation: rise 0.55s ease forwards;
	}

	.card:nth-of-type(1) { animation-delay: 0.05s; }
	.card:nth-of-type(2) { animation-delay: 0.12s; }
	.card:nth-of-type(3) { animation-delay: 0.19s; }
	.card:nth-of-type(4) { animation-delay: 0.26s; }
	.card:nth-of-type(5) { animation-delay: 0.33s; }
	.card:nth-of-type(6) { animation-delay: 0.4s; }

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.card {
			animation: none;
			opacity: 1;
		}
	}

	h2 {
		font-size: 1.1rem;
		font-weight: 400;
		letter-spacing: 2px;
		color: var(--ui-text);
	}

	.note {
		margin: 0.4rem 0 1.75rem;
		font-size: 0.82rem;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
	}

	.soft-empty {
		font-size: 0.9rem;
		color: var(--ui-text-muted);
		letter-spacing: 0.5px;
	}

	/* ── radar legend ── */
	.radar-legend {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px 24px;
		margin-top: 1.25rem;
	}

	.rl {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-size: 0.8rem;
		letter-spacing: 0.5px;
		color: var(--ui-text-soft);
	}

	.swatch {
		width: 22px;
		height: 0;
		border-bottom: 2px solid var(--ui-accent);
	}

	.swatch.dashed {
		border-bottom: 2px dashed var(--ui-text-soft);
	}

	/* ── seasons ── */
	.seasons {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
		gap: 1.25rem;
	}

	.season {
		background: var(--ui-input);
		border: 1px solid var(--ui-input-border);
		border-radius: 12px;
		padding: 1rem 1.15rem;
	}

	.season-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
	}

	.season-month {
		font-size: 0.95rem;
		letter-spacing: 1px;
		color: var(--ui-text);
	}

	.season-count {
		font-size: 0.75rem;
		color: var(--ui-text-muted);
		white-space: nowrap;
	}

	.season-report {
		margin: 0.5rem 0 0.9rem;
		font-size: 0.85rem;
		font-style: italic;
		letter-spacing: 0.3px;
		color: var(--ui-text-soft);
	}

	.season-bars {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	.bar-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.bar-label {
		flex: 0 0 5.5rem;
		font-size: 0.72rem;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
	}

	.bar-track {
		flex: 1;
		height: 5px;
		border-radius: 3px;
		background: var(--ui-bar-bg);
		overflow: hidden;
	}

	.bar-fill {
		display: block;
		height: 100%;
		border-radius: 3px;
		opacity: 0.85;
	}

	/* ── word cloud ── */
	.cloud {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.6rem 1.4rem;
		line-height: 1.5;
	}

	.cloud-word {
		letter-spacing: 0.5px;
	}

	.cloud-count {
		margin-left: 3px;
		font-size: 0.6em;
		color: var(--ui-text-muted);
	}

	/* ── song shelf ── */
	.shelf {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
		gap: 1rem;
	}

	.song-card {
		position: relative;
		display: flex;
		gap: 0.85rem;
		align-items: flex-start;
		background: var(--ui-input);
		border: 1px solid var(--ui-input-border);
		border-radius: 12px;
		padding: 0.85rem;
	}

	.song-art {
		width: 56px;
		height: 56px;
		border-radius: 8px;
		object-fit: cover;
		flex-shrink: 0;
	}

	.song-meta {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}

	.song-title {
		font-size: 0.9rem;
		color: var(--ui-text);
		text-decoration: none;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.song-title:hover {
		color: var(--ui-accent-hover);
	}

	.song-artist {
		font-size: 0.78rem;
		color: var(--ui-text-soft);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.flower-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		margin-top: 4px;
		font-size: 0.75rem;
		letter-spacing: 0.5px;
		color: var(--ui-tag-text);
		text-decoration: none;
	}

	.flower-link:hover {
		color: var(--ui-accent-hover);
	}

	.thumb {
		display: inline-block;
		width: 30px;
		height: 30px;
		border-radius: 6px;
		background: var(--ui-flower-bg);
		overflow: hidden;
		flex-shrink: 0;
	}

	.thumb :global(canvas) {
		width: 30px;
		height: 30px;
	}

	.thumb :global(.name) {
		display: none;
	}

	.song-count {
		position: absolute;
		top: 10px;
		right: 12px;
		font-size: 0.72rem;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--ui-tag);
		color: var(--ui-tag-text);
	}

	/* ── milestones ── */
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
		gap: 1rem;
	}

	.tile {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		text-align: center;
		background: var(--ui-input);
		border: 1px solid var(--ui-input-border);
		border-radius: 12px;
		padding: 1.15rem 0.75rem;
	}

	.tile-value {
		font-size: 1.6rem;
		letter-spacing: 1px;
		color: var(--ui-text);
	}

	.tile-small {
		font-size: 1rem;
	}

	.tile-link {
		text-decoration: none;
	}

	.tile-link:hover {
		color: var(--ui-accent-hover);
	}

	.tile-label {
		font-size: 0.72rem;
		letter-spacing: 0.5px;
		color: var(--ui-text-muted);
	}

	/* ── small screens ── */
	@media (max-width: 600px) {
		.content {
			padding: 2.5rem 1rem 4rem;
		}

		.card {
			padding: 1.4rem 1.1rem;
			margin-bottom: 1.5rem;
		}

		h1 {
			font-size: 1.7rem;
		}
	}
</style>
