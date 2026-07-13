<script lang="ts">
	interface Props {
		color: string | null;
		onchange: (color: string | null) => void;
		locked?: boolean;
	}

	let { color, onchange, locked = false }: Props = $props();

	const swatches = [
		'#c9a9a6',
		'#d4b483',
		'#c3c69b',
		'#9ec1a3',
		'#8fb8c9',
		'#9a9ec9',
		'#b89ac9',
		'#c98aa9',
		'#a8a29b',
		'#6b7d8f'
	];

	const isCustom = $derived(color !== null && !swatches.includes(color));

	function pick(c: string) {
		if (locked) return;
		onchange(c);
	}

	function handleCustom(e: Event) {
		const value = (e.target as HTMLInputElement).value;
		if (/^#[0-9a-fA-F]{6}$/.test(value)) {
			onchange(value.toLowerCase());
		}
	}

	function clear() {
		if (locked) return;
		onchange(null);
	}
</script>

<div class="color-of-day">
	<span class="heading">color of the day</span>
	<div class="swatch-row" role="group" aria-label="color of the day">
		{#each swatches as c}
			<button
				class="swatch"
				class:active={color === c}
				style="background: {c}"
				onclick={() => pick(c)}
				disabled={locked}
				aria-label="pick {c}"
				aria-pressed={color === c}
			></button>
		{/each}
		<label class="custom" class:active={isCustom} aria-label="pick a custom color">
			<input
				type="color"
				class="custom-input"
				value={isCustom && color ? color : '#c9a9a6'}
				oninput={handleCustom}
				disabled={locked}
			/>
			{#if isCustom && color}
				<span class="custom-fill" style="background: {color}"></span>
			{:else}
				<span class="custom-plus" aria-hidden="true">+</span>
			{/if}
		</label>
		{#if color !== null && !locked}
			<button class="clear-btn" onclick={clear} aria-label="clear color">&times;</button>
		{/if}
	</div>
</div>

<style>
	.color-of-day {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.heading {
		font-size: 11px;
		color: var(--ui-text-muted);
		letter-spacing: 0.03em;
	}

	.swatch-row {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.swatch {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 2px solid transparent;
		cursor: var(--cursor-pointer, pointer);
		padding: 0;
		transition: transform 0.15s, border-color 0.15s;
	}
	.swatch:hover:not(:disabled) {
		transform: scale(1.15);
	}
	.swatch.active {
		border-color: var(--ui-text);
	}
	.swatch:disabled {
		opacity: 0.5;
		cursor: default;
	}

	@media (prefers-reduced-motion: reduce) {
		.swatch {
			transition: none;
		}
		.swatch:hover:not(:disabled) {
			transform: none;
		}
	}

	.custom {
		position: relative;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 1px dashed var(--ui-text-muted);
		cursor: var(--cursor-pointer, pointer);
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		flex-shrink: 0;
	}
	.custom.active {
		border: 2px solid var(--ui-text);
	}
	.custom:focus-within {
		border-color: var(--ui-input-focus);
		border-style: solid;
	}

	.custom-input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		opacity: 0;
		cursor: var(--cursor-pointer, pointer);
		border: none;
		padding: 0;
	}
	.custom-input:disabled {
		cursor: default;
	}

	.custom-fill {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		pointer-events: none;
	}

	.custom-plus {
		font-size: 13px;
		color: var(--ui-text-muted);
		line-height: 1;
		pointer-events: none;
	}

	.clear-btn {
		background: none;
		border: none;
		font-size: 16px;
		color: var(--ui-text-muted);
		cursor: var(--cursor-pointer, pointer);
		padding: 2px 6px;
		line-height: 1;
		transition: color 0.2s;
	}
	.clear-btn:hover {
		color: var(--ui-text);
	}
</style>
