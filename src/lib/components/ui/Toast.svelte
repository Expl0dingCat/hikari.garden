<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { toasts } from '$lib/stores/toast.js';

	const reduceMotion =
		typeof window !== 'undefined' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const dur = reduceMotion ? 0 : 250;
</script>

<div class="toast-host" aria-live="polite">
	{#each $toasts as item (item.id)}
		<div
			class="toast {item.tone}"
			in:fly={{ y: 12, duration: dur }}
			out:fade={{ duration: dur }}
		>
			{item.message}
		</div>
	{/each}
</div>

<style>
	.toast-host {
		position: fixed;
		bottom: 28px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 400;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		pointer-events: none;
	}

	.toast {
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		border-radius: 12px;
		padding: 10px 18px;
		font-size: 13px;
		letter-spacing: 0.5px;
		color: var(--ui-text-soft);
		box-shadow: var(--ui-shadow);
		max-width: min(420px, calc(100vw - 40px));
		text-align: center;
	}

	.toast.warn {
		border-color: rgba(224, 80, 80, 0.35);
		color: #e05050;
	}
</style>
