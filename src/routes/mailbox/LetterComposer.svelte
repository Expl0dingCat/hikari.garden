<script lang="ts">
	import type { Letter } from '$lib/types.js';
	import Button from '$lib/components/ui/Button.svelte';
	import Chip from '$lib/components/ui/Chip.svelte';
	import Field from '$lib/components/ui/Field.svelte';
	import { toast } from '$lib/stores/toast.js';
	import { addDays, addMonths, formatDay } from './mailbox-utils.js';

	interface Props {
		today: string;
		todayEntry: { id: string; title?: string } | null;
		oncreated: (letter: Letter) => void;
	}

	let { today, todayEntry, oncreated }: Props = $props();

	const minDate = addDays(today, 1);
	const quickDates = [
		{ label: '6 months', date: addMonths(today, 6) },
		{ label: '1 year', date: addMonths(today, 12) },
		{ label: '5 years', date: addMonths(today, 60) }
	];

	let body = $state('');
	let unlockDate = $state(addMonths(today, 12));
	let tieToFlower = $state(false);
	let sealing = $state(false);

	let canSeal = $derived(body.trim().length > 0 && unlockDate >= minDate && !sealing);

	async function seal() {
		if (!canSeal) return;
		sealing = true;
		try {
			const res = await fetch('/api/letters', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					body: body.trim(),
					unlockDate,
					entryId: tieToFlower && todayEntry ? todayEntry.id : undefined
				})
			});
			if (!res.ok) {
				toast('the letter slipped from the envelope — try again', 'warn');
				return;
			}
			const letter: Letter = await res.json();
			// never keep the body around once it's sealed
			oncreated({ ...letter, body: '' });
			body = '';
			unlockDate = addMonths(today, 12);
			tieToFlower = false;
			toast('sealed. it will wait for you.');
		} catch {
			toast('the letter slipped from the envelope — try again', 'warn');
		} finally {
			sealing = false;
		}
	}
</script>

<section class="composer" aria-label="write to the future">
	<h2>write to the future</h2>
	<p class="whisper">whatever you say here will be sealed until the day you choose.</p>

	<textarea
		bind:value={body}
		placeholder="dear future me..."
		rows="8"
		disabled={sealing}
	></textarea>

	<div class="when">
		<Field label="unlock on" hint="opens {formatDay(unlockDate)}">
			<input type="date" bind:value={unlockDate} min={minDate} disabled={sealing} />
		</Field>
		<div class="quick" role="group" aria-label="quick unlock dates">
			{#each quickDates as q (q.label)}
				<Chip
					selected={unlockDate === q.date}
					onclick={() => (unlockDate = q.date)}
					disabled={sealing}
				>
					{q.label}
				</Chip>
			{/each}
		</div>
	</div>

	{#if todayEntry}
		<label class="tie">
			<input type="checkbox" bind:checked={tieToFlower} disabled={sealing} />
			<span>tie to today's flower{todayEntry.title ? ` — ${todayEntry.title}` : ''}</span>
		</label>
	{/if}

	<div class="actions">
		<Button variant="primary" disabled={!canSeal} onclick={seal}>
			{sealing ? 'sealing...' : 'seal it'}
		</Button>
	</div>
</section>

<style>
	.composer {
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		border-radius: 20px;
		padding: 28px;
		box-shadow: var(--ui-shadow);
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	h2 {
		font-size: 18px;
		font-weight: normal;
		color: var(--ui-text);
		letter-spacing: 1px;
	}

	.whisper {
		font-size: 12px;
		color: var(--ui-text-muted);
		margin-top: -10px;
	}

	textarea {
		font-family: inherit;
		font-size: 15px;
		line-height: 1.8;
		padding: 16px;
		border-radius: 14px;
		border: 1px solid var(--ui-input-border);
		background: var(--ui-input);
		color: var(--ui-text);
		resize: vertical;
		min-height: 160px;
	}

	textarea::placeholder {
		color: var(--ui-text-muted);
	}

	textarea:focus {
		outline: none;
		border-color: var(--ui-input-focus);
	}

	.when {
		display: flex;
		align-items: flex-end;
		gap: 16px;
		flex-wrap: wrap;
	}

	input[type='date'] {
		font-family: inherit;
		font-size: 13px;
		padding: 8px 12px;
		border-radius: 10px;
		border: 1px solid var(--ui-input-border);
		background: var(--ui-input);
		color: var(--ui-text);
		color-scheme: light dark;
	}

	input[type='date']:focus {
		outline: none;
		border-color: var(--ui-input-focus);
	}

	.quick {
		display: flex;
		gap: 8px;
		padding-bottom: 20px;
	}

	.tie {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		color: var(--ui-text-soft);
		width: fit-content;
	}

	.tie input {
		accent-color: var(--ui-accent);
	}

	.actions {
		display: flex;
		justify-content: flex-end;
	}

	@media (max-width: 600px) {
		.composer {
			padding: 20px;
		}
		.when {
			flex-direction: column;
			align-items: stretch;
		}
		.quick {
			padding-bottom: 0;
		}
	}
</style>
