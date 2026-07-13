<script lang="ts">
	import { onMount } from 'svelte';
	import { ambientAudio } from '$lib/audio/AmbientAudio';

	interface Props {
		ontoggle?: (on: boolean) => void;
	}

	let { ontoggle }: Props = $props();

	let on = $state(false);
	let hinting = $state(false);
	let volume = $state(0.5);

	onMount(() => {
		const storedVolume = localStorage.getItem('hikari-volume');
		if (storedVolume !== null) {
			const v = parseFloat(storedVolume);
			if (!Number.isNaN(v)) volume = Math.min(1, Math.max(0, v));
		}
		ambientAudio.setVolume(volume);

		// browsers block autoplay — if sound was on last time, just hint gently
		if (localStorage.getItem('hikari-audio') === 'on') {
			hinting = true;
		}

		return () => {
			if (ambientAudio.running) ambientAudio.stop();
		};
	});

	async function toggle() {
		hinting = false;
		if (on) {
			ambientAudio.stop();
			on = false;
			localStorage.setItem('hikari-audio', 'off');
		} else {
			try {
				await ambientAudio.start();
				ambientAudio.setVolume(volume);
				on = true;
				localStorage.setItem('hikari-audio', 'on');
			} catch {
				on = false;
			}
		}
		ontoggle?.(on);
	}

	function onVolumeInput(e: Event) {
		const v = parseFloat((e.currentTarget as HTMLInputElement).value);
		if (Number.isNaN(v)) return;
		volume = v;
		ambientAudio.setVolume(v);
		localStorage.setItem('hikari-volume', String(v));
	}
</script>

<div class="audio-toggle">
	<button
		type="button"
		class="token"
		class:on
		class:hinting
		aria-pressed={on}
		aria-label={on ? 'turn ambient sound off' : 'turn ambient sound on'}
		title={hinting ? 'the garden remembers your sound — tap to listen' : 'ambient sound'}
		onclick={toggle}
	>
		<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
			<!-- a small leaf that hums -->
			<path
				d="M6 14c0-4.5 3.5-8 9-8 .5 0 1 .03 1.5.1C16 12.5 12.5 16 8 16c-.7 0-1.4-.07-2-.2z"
				fill="currentColor"
				opacity="0.85"
			/>
			<path
				d="M6 14c2.5-3 5-4.5 8-5.5"
				stroke="currentColor"
				stroke-width="1"
				stroke-linecap="round"
				opacity="0.5"
			/>
			{#if on}
				<path
					d="M18.5 15.5c1-1 1-2.5 0-3.5M20 17.5c1.8-1.8 1.8-5.7 0-7.5"
					stroke="currentColor"
					stroke-width="1.4"
					stroke-linecap="round"
					opacity="0.7"
				/>
			{:else}
				<path
					d="M5 19 19 5"
					stroke="currentColor"
					stroke-width="1.4"
					stroke-linecap="round"
					opacity="0.7"
				/>
			{/if}
		</svg>
	</button>

	<div class="volume">
		<input
			type="range"
			min="0"
			max="1"
			step="0.05"
			value={volume}
			aria-label="ambient volume"
			oninput={onVolumeInput}
		/>
	</div>
</div>

<style>
	.audio-toggle {
		position: relative;
		display: inline-flex;
		width: 40px;
		height: 40px;
	}

	.token {
		width: 40px;
		height: 40px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		border-radius: 50%;
		border: 1px solid var(--ui-card-border);
		background: var(--ui-card);
		box-shadow: var(--ui-card-shadow);
		color: var(--ui-text-muted);
		cursor: inherit;
		transition: color 0.3s, border-color 0.3s, box-shadow 0.3s;
	}

	.token:hover {
		color: var(--ui-text-soft);
		border-color: var(--ui-input-focus);
	}

	.token:focus-visible {
		outline: 1px solid var(--ui-input-focus);
		outline-offset: 2px;
	}

	.token.on {
		color: var(--ui-accent);
		border-color: var(--ui-input-focus);
		box-shadow: 0 0 12px var(--ui-glow);
	}

	.token.hinting {
		animation: audio-hint 2.6s ease-in-out infinite;
	}

	@keyframes audio-hint {
		0%,
		100% {
			box-shadow: 0 0 0 var(--ui-glow);
		}
		50% {
			box-shadow: 0 0 14px var(--ui-glow);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.token.hinting {
			animation: none;
			box-shadow: 0 0 10px var(--ui-glow);
		}
	}

	/* tiny vertical volume slider — fine pointers only */
	.volume {
		display: none;
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		transform: translateX(-50%);
		padding: 10px 6px;
		border: 1px solid var(--ui-card-border);
		border-radius: 10px;
		background: var(--ui-card);
		box-shadow: var(--ui-card-shadow);
	}

	@media (hover: hover) and (pointer: fine) {
		.audio-toggle:hover .volume,
		.audio-toggle:focus-within .volume {
			display: block;
		}
	}

	.volume input {
		writing-mode: vertical-lr;
		direction: rtl;
		width: 14px;
		height: 72px;
		accent-color: var(--ui-accent);
		cursor: inherit;
	}
</style>
