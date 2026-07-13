<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fade, scale } from 'svelte/transition';
	import { focusTrap } from '$lib/actions/focusTrap.js';
	import { cursorDefault } from '$lib/stores/garden.js';

	interface Props {
		open: boolean;
		onclose: () => void;
		label: string;
		size?: 'sm' | 'md' | 'lg';
		children: Snippet;
		footer?: Snippet;
	}

	let { open, onclose, label, size = 'md', children, footer }: Props = $props();

	const reduceMotion =
		typeof window !== 'undefined' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	const fadeDur = reduceMotion ? 0 : 200;
	const scaleDur = reduceMotion ? 0 : 220;

	function handleKeydown(e: KeyboardEvent) {
		if (open && e.key === 'Escape') onclose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="overlay"
		style="cursor:{$cursorDefault}"
		transition:fade={{ duration: fadeDur }}
		onclick={onclose}
	>
		<div
			class="dialog {size}"
			role="dialog"
			aria-modal="true"
			aria-label={label}
			tabindex="-1"
			use:focusTrap
			transition:scale={{ duration: scaleDur, start: 0.95 }}
			onclick={(e) => e.stopPropagation()}
		>
			<div class="dialog-body">
				{@render children()}
			</div>
			{#if footer}
				<div class="dialog-footer">
					{@render footer()}
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.overlay {
		position: fixed;
		inset: 0;
		z-index: 200;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--ui-overlay);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
	}

	.dialog {
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		border-radius: 20px;
		padding: 36px 32px;
		box-shadow: var(--ui-shadow);
		color: var(--ui-text);
		max-height: 85vh;
		overflow-y: auto;
	}

	.sm {
		width: 300px;
	}
	.md {
		width: 420px;
		max-width: calc(100vw - 40px);
	}
	.lg {
		width: 560px;
		max-width: calc(100vw - 40px);
	}

	.dialog-footer {
		display: flex;
		justify-content: flex-end;
		gap: 10px;
		margin-top: 24px;
	}
</style>
