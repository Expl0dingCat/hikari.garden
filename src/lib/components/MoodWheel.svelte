<script lang="ts">
	import { MOOD_WORDS, blendMoodWords } from '$lib/generation/MoodWords.js';
	import type { MoodVector } from '$lib/types.js';

	interface Props {
		moodWords: string[];
		onchange: (words: string[], blended: MoodVector) => void;
		locked?: boolean;
	}

	let { moodWords, onchange, locked = false }: Props = $props();

	// intentional: seed local selection from the initial prop value
	// svelte-ignore state_referenced_locally
	let selected = $state<string[]>([...moodWords]);
	let refusing = $state<string | null>(null);
	let refuseTimer: ReturnType<typeof setTimeout>;

	// arrange the lexicon as a gentle color wheel — chips drift through the hues
	const wheel = [...MOOD_WORDS].sort((a, b) => a.hue - b.hue);

	function toggle(word: string) {
		if (locked) return;
		if (selected.includes(word)) {
			selected = selected.filter((s) => s !== word);
		} else if (selected.length >= 3) {
			refusing = word;
			clearTimeout(refuseTimer);
			refuseTimer = setTimeout(() => (refusing = null), 450);
			return;
		} else {
			selected = [...selected, word];
		}
		onchange(selected, blendMoodWords(selected));
	}
</script>

<div class="mood-wheel" class:locked>
	<div class="readout" aria-live="polite">
		{#if selected.length === 0}
			<span class="hint">how does today feel? pick up to three words</span>
		{:else}
			{#each selected as word, i (word)}
				{#if i > 0}<span class="dot">·</span>{/if}
				<span class="chosen">{word}</span>
			{/each}
		{/if}
	</div>

	<div class="cluster" role="group" aria-label="mood words">
		{#each wheel as m (m.word)}
			<button
				type="button"
				class="chip"
				class:on={selected.includes(m.word)}
				class:refuse={refusing === m.word}
				style="--hue: {m.hue}"
				aria-pressed={selected.includes(m.word)}
				disabled={locked}
				onclick={() => toggle(m.word)}
			>
				{m.word}
			</button>
		{/each}
	</div>
</div>

<style>
	.mood-wheel {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}

	.readout {
		min-height: 20px;
		text-align: center;
		font-size: 12px;
		color: var(--ui-text-soft);
		letter-spacing: 0.03em;
	}

	.hint {
		color: var(--ui-text-muted);
		font-style: italic;
	}

	.chosen {
		color: var(--ui-text);
	}

	.dot {
		margin: 0 6px;
		color: var(--ui-text-muted);
	}

	.cluster {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 6px;
		padding: 12px;
		border-radius: 16px;
		background: var(--ui-bar-bg);
		border: 1px solid var(--ui-divider);
		max-height: 220px;
		overflow-y: auto;
	}

	.chip {
		appearance: none;
		font: inherit;
		font-size: 12px;
		line-height: 1;
		padding: 6px 10px;
		border-radius: 999px;
		border: 1px solid var(--ui-input-border);
		background: var(--ui-input);
		color: var(--ui-text-soft);
		cursor: pointer;
		transition:
			border-color 0.2s ease,
			box-shadow 0.2s ease,
			color 0.2s ease,
			transform 0.15s ease;
	}

	.chip:hover:not(:disabled) {
		border-color: hsl(var(--hue) 50% 55% / 0.5);
		color: var(--ui-text);
	}

	.chip:focus-visible {
		outline: 2px solid var(--ui-accent);
		outline-offset: 2px;
	}

	.chip.on {
		border-color: hsl(var(--hue) 60% 55% / 0.8);
		color: var(--ui-text);
		box-shadow:
			0 0 10px hsl(var(--hue) 70% 55% / 0.35),
			inset 0 0 6px hsl(var(--hue) 70% 55% / 0.15);
	}

	.chip.refuse {
		animation: shake 0.4s ease;
	}

	.chip:disabled {
		cursor: default;
		opacity: 0.55;
	}

	.locked .cluster {
		opacity: 0.8;
	}

	@keyframes shake {
		0%,
		100% {
			transform: translateX(0);
		}
		25% {
			transform: translateX(-3px);
		}
		50% {
			transform: translateX(3px);
		}
		75% {
			transform: translateX(-2px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.chip {
			transition: none;
		}
		.chip.refuse {
			animation: none;
		}
	}
</style>
