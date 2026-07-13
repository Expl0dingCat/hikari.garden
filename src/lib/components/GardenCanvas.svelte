<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { GardenEngine } from '$lib/engine/GardenEngine.js';
	import { entries, monthEntries, selectedFlower, currentMonth, availableMonths, titleWaveTrigger, pendingDeepLink, STARRED_MONTH } from '$lib/stores/garden.js';
	import { get } from 'svelte/store';
	import type { JournalEntry } from '$lib/types.js';
	import { generateHaiku } from '$lib/engine/HaikuGenerator.js';
	import FlowerA11yList from '$lib/components/FlowerA11yList.svelte';
	import { env } from '$env/dynamic/public';
	let canvas: HTMLCanvasElement;
	let engine: GardenEngine;

	export function getEngine(): GardenEngine | null { return engine ?? null; }
	let unsub: (() => void) | null = null;
	let unsubAll: (() => void) | null = null;
	let unsubWave: (() => void) | null = null;
	let handleResize: (() => void) | null = null;

	let tooltipEntry = $state<JournalEntry | null>(null);
	let tooltipX = $state(0);
	let tooltipY = $state(0);
	let whisperText = $state<string | null>(null);
	let whisperTimer: ReturnType<typeof setTimeout> | null = null;
	let lastWhisperEntryId: string | null = null;

	let todayPins = $state<{ entry: JournalEntry; x: number; y: number }[]>([]);
	let latestPin = $state<{ entry: JournalEntry; x: number; y: number } | null>(null);

	let isLatestMonth = $derived(
		$availableMonths.length === 0 ||
		$currentMonth === $availableMonths[$availableMonths.length - 1]
	);

	let loadedIds: string = '';

	function formatMonthLabel(month: string): string {
		if (month === STARRED_MONTH) return 'the starred garden';
		const d = new Date(month + '-01T00:00:00');
		return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toLowerCase();
	}

	let monthLabel = $derived(formatMonthLabel($currentMonth));
	let canvasLabel = $derived(
		`${$monthEntries.length} ${$monthEntries.length === 1 ? 'flower' : 'flowers'} blooming in ${monthLabel}`
	);

	function handleA11ySelect(entry: JournalEntry) {
		if (!engine) return;
		engine.centerOnFlower(entry.id);
		engine.onFlowerClick?.(entry);
	}

	function formatTooltipDate(dateStr: string): string {
		const d = new Date(dateStr + 'T00:00:00');
		return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
	}

	onMount(() => {
		engine = new GardenEngine();
		engine.ownerTimezone = env.PUBLIC_OWNER_TIMEZONE || 'America/Toronto';
		engine.init(canvas).then(() => {
			if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
				engine.setQuality('low');
			}

			engine.onFlowerClick = (entry: JournalEntry) => {
				selectedFlower.set(entry);
			};

			engine.onFlowerHover = (entry, sx, sy) => {
				tooltipEntry = entry;
				tooltipX = sx;
				tooltipY = sy;

				// Flower whispers: show text excerpt after 3s hover
				if (entry && entry.id !== lastWhisperEntryId) {
					lastWhisperEntryId = entry.id;
					whisperText = null;
					if (whisperTimer) clearTimeout(whisperTimer);
					whisperTimer = setTimeout(() => {
						// 1% chance: flower whispers a haiku instead
						const dayHash = Math.floor(Date.now() / 86400000);
						const roll = ((entry.flowerSeed * 31 + dayHash) % 100);
						if (roll === 0) {
							whisperText = generateHaiku(entry.mood, entry.flowerSeed);
						} else if (entry.text) {
							// Take first sentence or first 60 chars
							const raw = entry.text.replace(/[#*_~`>[\]]/g, '').trim();
							const firstSentence = raw.split(/[.!?\n]/)[0]?.trim();
							whisperText = firstSentence
								? firstSentence.slice(0, 60) + (firstSentence.length > 60 ? '...' : '')
								: null;
						}
					}, 3000);
				} else if (!entry) {
					lastWhisperEntryId = null;
					whisperText = null;
					if (whisperTimer) clearTimeout(whisperTimer);
				}
			};

			engine.onTodayFlowers = (positions) => {
				todayPins = positions;
			};

			engine.onLatestFlower = (pos) => {
				latestPin = pos;
			};

			// Title wave easter egg
			let waveCount = 0;
			unsubWave = titleWaveTrigger.subscribe((n) => {
				if (n > waveCount) {
					waveCount = n;
					engine.triggerTitleWave();
				}
			});

			// Wait one frame so the WebGL context is fully ready before loading textures
			requestAnimationFrame(() => {
				// Full, unfiltered entry list — streak, hybrid pairing, and the
				// resurfacing petal must see every month, not just the loaded view
				unsubAll = entries.subscribe((all) => {
					engine.setAllEntries(all);
				});

				unsub = monthEntries.subscribe((e) => {
					const newIds = e.map((x) => x.id).join(',');
					if (newIds === loadedIds) {
						// Only data changed (e.g. smell count), update entry refs without re-rendering
						engine.updateEntryData(e);
						return;
					}
					const isAdd = loadedIds.length > 0 && e.length > 0 && newIds.startsWith(loadedIds);
					const isFirstLoad = loadedIds.length === 0;
					loadedIds = newIds;

					// Consume a pending deep link on ANY load — echo visits switch
					// months long after first load, not only on ?flower= entry
					const deepId = get(pendingDeepLink);
					if (deepId) {
						// Always consume: a stale id left in the store would pop a
						// phantom reveal the next time this component mounts
						pendingDeepLink.set(null);
						const target = e.find((entry) => entry.id === deepId);
						if (target) {
							// Set before loadEntries so the camera focuses on it
							engine.deepLinkFlowerId = deepId;
							// Open overlay immediately
							selectedFlower.set(target);
						}
					}

					if (isAdd) {
						// New flower added — reload without grow-in, recenter to latest
						engine.loadEntries(e, true);
						engine.checkMilestone(e.length);
					} else if (isFirstLoad) {
						// Initial load — grow in from center
						engine.loadEntries(e);
					} else {
						// Month switch — shrink out old, grow in new
						engine.transitionEntries(e);
					}
				});
			});
		});

		handleResize = () => engine?.resize();
		window.addEventListener('resize', handleResize);

		return () => {
			window.removeEventListener('resize', handleResize!);
			unsub?.();
			unsubAll?.();
			unsubWave?.();
		};
	});

	onDestroy(() => {
		engine?.destroy();
	});
</script>

<div class="garden-wrapper">
	<FlowerA11yList entries={$monthEntries} {monthLabel} onSelect={handleA11ySelect} />

	<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
	<canvas bind:this={canvas} role="img" aria-label={canvasLabel}></canvas>

	{#each todayPins as pin (pin.entry.id)}
		{#if !latestPin || !isLatestMonth || pin.entry.id !== latestPin.entry.id}
			<div
				class="pin today-pin"
				style="left: {pin.x}px; top: {pin.y}px"
			>
				today
			</div>
		{/if}
	{/each}

	{#if latestPin && isLatestMonth}
		<div
			class="pin latest-pin"
			style="left: {latestPin.x}px; top: {latestPin.y}px"
		>
			latest
		</div>
	{/if}

	{#if tooltipEntry}
		<div
			class="flower-tooltip"
			style="left: {tooltipX}px; top: {tooltipY}px"
		>
			{formatTooltipDate(tooltipEntry.date)}
		</div>
	{/if}

	{#if whisperText && tooltipEntry}
		<div
			class="flower-whisper"
			style="left: {tooltipX}px; top: {tooltipY}px"
		>
			"{whisperText}"
		</div>
	{/if}
</div>

<style>
	.garden-wrapper {
		position: fixed;
		inset: 0;
		z-index: 0;
		background: inherit;
	}
	canvas {
		width: 100%;
		height: 100%;
		display: block;
	}

	.flower-tooltip {
		position: absolute;
		transform: translate(-50%, -100%);
		margin-top: -12px;
		padding: 3px 10px;
		border-radius: 6px;
		background: rgba(0, 0, 0, 0.55);
		color: rgba(255, 255, 255, 0.85);
		font-size: 11px;
		letter-spacing: 0.4px;
		white-space: nowrap;
		pointer-events: none;
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
	}

	.pin {
		position: absolute;
		transform: translate(-50%, -100%);
		margin-top: -6px;
		padding: 2px 8px;
		border-radius: 5px;
		font-size: 10px;
		letter-spacing: 0.8px;
		white-space: nowrap;
		pointer-events: none;
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
	}

	.today-pin {
		background: rgba(0, 0, 0, 0.4);
		color: rgba(255, 255, 255, 0.8);
	}

	.latest-pin {
		background: rgba(80, 60, 10, 0.55);
		color: rgba(255, 220, 100, 0.95);
		border: 1px solid rgba(255, 200, 60, 0.35);
	}

	.flower-whisper {
		position: absolute;
		transform: translate(-50%, -100%);
		margin-top: -30px;
		padding: 4px 12px;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.45);
		color: rgba(255, 255, 255, 0.6);
		font-size: 11px;
		font-style: italic;
		letter-spacing: 0.3px;
		white-space: nowrap;
		pointer-events: none;
		backdrop-filter: blur(8px);
		-webkit-backdrop-filter: blur(8px);
		max-width: 250px;
		overflow: hidden;
		text-overflow: ellipsis;
		animation: whisperFade 0.8s ease-in;
	}

	@keyframes whisperFade {
		from { opacity: 0; }
		to { opacity: 1; }
	}
</style>
