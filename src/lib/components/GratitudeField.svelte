<script lang="ts">
	interface Props {
		lines: string[];
		onchange: (lines: string[]) => void;
		locked?: boolean;
	}

	let { lines, onchange, locked = false }: Props = $props();

	const MAX_LEN = 140;

	let local = $state<string[]>(['', '', '']);

	// populate initially and re-sync from the outside only when the meaningful content differs
	$effect(() => {
		const ext = lines
			.map((l) => l.trim())
			.filter((l) => l.length > 0)
			.join('\n');
		const own = local
			.map((l) => l.trim())
			.filter((l) => l.length > 0)
			.join('\n');
		if (ext !== own) {
			local = [lines[0] ?? '', lines[1] ?? '', lines[2] ?? ''];
		}
	});

	function handleInput() {
		onchange(local.map((l) => l.trim()).filter((l) => l.length > 0));
	}
</script>

<div class="gratitude-field">
	<span class="heading">three small gratitudes</span>
	{#each local as _, i}
		<div class="row">
			<span class="row-mark" aria-hidden="true">·</span>
			<input
				class="row-input"
				type="text"
				maxlength={MAX_LEN}
				placeholder="one small thing..."
				bind:value={local[i]}
				oninput={handleInput}
				disabled={locked}
				aria-label="gratitude {i + 1}"
			/>
		</div>
	{/each}
</div>

<style>
	.gratitude-field {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.heading {
		font-size: 11px;
		color: var(--ui-text-muted);
		letter-spacing: 0.03em;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 10px;
		border: 1px solid var(--ui-input-border);
		border-radius: 10px;
		background: transparent;
		transition: border-color 0.2s;
	}
	.row:focus-within {
		border-color: var(--ui-input-focus);
	}

	.row-mark {
		color: var(--ui-text-muted);
		flex-shrink: 0;
		font-size: 14px;
		line-height: 1;
	}

	.row-input {
		flex: 1;
		min-width: 0;
		border: none;
		background: transparent;
		outline: none;
		font-family: inherit;
		font-size: 13px;
		color: var(--ui-text);
	}
	.row-input::placeholder {
		color: var(--ui-text-muted);
	}
	.row-input:disabled {
		opacity: 0.5;
	}
</style>
