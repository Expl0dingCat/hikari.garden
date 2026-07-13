<script lang="ts">
	import { env } from '$env/dynamic/public';
	import type { Letter } from '$lib/types.js';
	import type { PageData } from './$types.js';
	import Button from '$lib/components/ui/Button.svelte';
	import Dialog from '$lib/components/ui/Dialog.svelte';
	import { toast } from '$lib/stores/toast.js';
	import LetterComposer from './LetterComposer.svelte';
	import OpeningCeremony from './OpeningCeremony.svelte';
	import { formatDay, formatStamp, waitLabel } from './mailbox-utils.js';

	let { data }: { data: PageData } = $props();

	const ownerTz = env.PUBLIC_OWNER_TIMEZONE || 'America/Toronto';
	const today = data.today;

	let letters = $state<Letter[]>(data.letters);
	let ceremonyLetter = $state<Letter | null>(null);
	let expandedId = $state<string | null>(null);
	let deleteTarget = $state<Letter | null>(null);
	let deleting = $state(false);

	// server list is sorted by unlock date; ready ones surface first
	let sealed = $derived(
		[...letters.filter((l) => !l.openedAt)].sort((a, b) => {
			const aReady = a.unlockDate <= today ? 0 : 1;
			const bReady = b.unlockDate <= today ? 0 : 1;
			return aReady - bReady || a.unlockDate.localeCompare(b.unlockDate);
		})
	);
	let opened = $derived(
		[...letters.filter((l) => l.openedAt)].sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0))
	);

	function handleCreated(letter: Letter) {
		letters = [...letters, letter];
	}

	function beginCeremony(letter: Letter) {
		if (letter.unlockDate > today) return;
		ceremonyLetter = letter;
	}

	function handleOpened(openedLetter: Letter) {
		letters = letters.map((l) => (l.id === openedLetter.id ? openedLetter : l));
		ceremonyLetter = null;
	}

	async function confirmDelete() {
		if (!deleteTarget || deleting) return;
		deleting = true;
		try {
			const res = await fetch(`/api/letters/${deleteTarget.id}`, { method: 'DELETE' });
			if (!res.ok) {
				toast('it would not let go — try again', 'warn');
				return;
			}
			const id = deleteTarget.id;
			letters = letters.filter((l) => l.id !== id);
			deleteTarget = null;
			toast('let go.');
		} catch {
			toast('it would not let go — try again', 'warn');
		} finally {
			deleting = false;
		}
	}
</script>

<svelte:head>
	<title>the mailbox — hikari.garden</title>
	<meta name="description" content="letters to the future" />
</svelte:head>

<div class="mailbox">
	<div class="inner">
		<header class="page-head">
			<a href="/" class="back">← garden</a>
			<h1>the mailbox</h1>
			<p class="tagline">letters to the future</p>
		</header>

		<LetterComposer {today} todayEntry={data.todayEntry} oncreated={handleCreated} />

		<section aria-label="waiting letters">
			<h2>waiting</h2>
			{#if sealed.length === 0}
				<p class="empty">nothing is waiting. write something for later.</p>
			{:else}
				<div class="sealed-grid">
					{#each sealed as letter (letter.id)}
						{@const ready = letter.unlockDate <= today}
						<button
							type="button"
							class="sealed-card"
							class:ready
							disabled={!ready}
							onclick={() => beginCeremony(letter)}
							aria-label={ready
								? `open the letter from ${formatStamp(letter.createdAt, ownerTz)}`
								: `sealed letter, unlocks ${formatDay(letter.unlockDate)}`}
						>
							<span class="bud" aria-hidden="true">{ready ? '✉' : '❀'}</span>
							<span class="unlock">{formatDay(letter.unlockDate)}</span>
							<span class="countdown">
								{ready ? 'ready' : waitLabel(today, letter.unlockDate)}
							</span>
							<span class="written">written {formatStamp(letter.createdAt, ownerTz)}</span>
						</button>
					{/each}
				</div>
			{/if}
		</section>

		<section aria-label="opened letters">
			<h2>opened</h2>
			{#if opened.length === 0}
				<p class="empty">no letters have been opened yet.</p>
			{:else}
				<div class="opened-list">
					{#each opened as letter (letter.id)}
						{@const expanded = expandedId === letter.id}
						<article class="opened-card">
							<button
								type="button"
								class="opened-head"
								aria-expanded={expanded}
								onclick={() => (expandedId = expanded ? null : letter.id)}
							>
								<span class="opened-title">from {formatStamp(letter.createdAt, ownerTz)}</span>
								<span class="opened-dates">
									unlocked {formatDay(letter.unlockDate)}
									{#if letter.openedAt}
										· opened {formatStamp(letter.openedAt, ownerTz)}
									{/if}
								</span>
								<span class="fold-hint" aria-hidden="true">{expanded ? '−' : '+'}</span>
							</button>
							{#if expanded}
								<div class="opened-body">
									<p class="letter-text">{letter.body}</p>
									<div class="opened-actions">
										<Button
											variant="ghost"
											size="sm"
											onclick={() => (deleteTarget = letter)}
										>
											let it go
										</Button>
									</div>
								</div>
							{/if}
						</article>
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>

{#if ceremonyLetter}
	<OpeningCeremony
		letter={ceremonyLetter}
		{ownerTz}
		onopened={handleOpened}
		oncancel={() => (ceremonyLetter = null)}
	/>
{/if}

<Dialog
	open={deleteTarget !== null}
	onclose={() => (deleteTarget = null)}
	label="let this letter go?"
	size="sm"
>
	<p class="confirm-text">let this letter go? it won't come back.</p>
	{#snippet footer()}
		<Button variant="ghost" onclick={() => (deleteTarget = null)}>keep it</Button>
		<Button variant="primary" disabled={deleting} onclick={confirmDelete}>
			{deleting ? 'letting go...' : 'let it go'}
		</Button>
	{/snippet}
</Dialog>

<style>
	.mailbox {
		position: fixed;
		inset: 0;
		overflow-y: auto;
		color: var(--ui-text, #ccc);
	}

	.inner {
		max-width: 640px;
		margin: 0 auto;
		padding: 48px 20px 96px;
		display: flex;
		flex-direction: column;
		gap: 40px;
	}

	.page-head {
		text-align: center;
	}

	.back {
		display: inline-block;
		font-size: 13px;
		color: var(--overlay-text, rgba(255, 255, 255, 0.7));
		text-decoration: none;
		letter-spacing: 1px;
		margin-bottom: 18px;
	}

	.back:hover {
		text-decoration: underline;
	}

	h1 {
		font-size: 30px;
		font-weight: normal;
		letter-spacing: 2px;
		color: var(--overlay-text, rgba(255, 255, 255, 0.7));
		text-shadow: var(--overlay-text-shadow, none);
	}

	.tagline {
		font-size: 13px;
		letter-spacing: 1.5px;
		color: var(--overlay-empty, rgba(255, 255, 255, 0.4));
		margin-top: 4px;
	}

	h2 {
		font-size: 15px;
		font-weight: normal;
		letter-spacing: 2px;
		color: var(--overlay-text, rgba(255, 255, 255, 0.7));
		margin-bottom: 14px;
	}

	.empty {
		font-size: 13px;
		color: var(--overlay-empty, rgba(255, 255, 255, 0.4));
	}

	/* ── waiting ── */

	.sealed-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
		gap: 14px;
	}

	.sealed-card {
		font-family: inherit;
		text-align: left;
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 18px;
		border-radius: 16px;
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		color: var(--ui-text-soft);
		cursor: inherit;
		transition: border-color 0.3s, box-shadow 0.3s;
	}

	.sealed-card:disabled {
		cursor: default;
	}

	.sealed-card.ready {
		border-color: var(--ui-input-focus);
		animation: soft-glow 3s ease-in-out infinite;
	}

	.sealed-card.ready:hover {
		border-color: var(--ui-accent);
	}

	@keyframes soft-glow {
		0%,
		100% {
			box-shadow: 0 0 10px var(--ui-glow);
		}
		50% {
			box-shadow: 0 0 26px var(--ui-glow);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.sealed-card.ready {
			animation: none;
			box-shadow: 0 0 18px var(--ui-glow);
		}
	}

	.bud {
		font-size: 20px;
		color: var(--ui-accent);
	}

	.unlock {
		font-size: 14px;
		color: var(--ui-text);
	}

	.countdown {
		font-size: 12px;
		color: var(--ui-tag-text);
	}

	.ready .countdown {
		color: var(--ui-accent);
		letter-spacing: 1.5px;
	}

	.written {
		font-size: 11px;
		color: var(--ui-text-muted);
	}

	/* ── opened ── */

	.opened-list {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.opened-card {
		background: var(--ui-card);
		border: 1px solid var(--ui-card-border);
		border-radius: 16px;
		overflow: hidden;
	}

	.opened-head {
		font-family: inherit;
		width: 100%;
		display: flex;
		align-items: baseline;
		gap: 12px;
		padding: 16px 18px;
		background: transparent;
		border: none;
		color: var(--ui-text);
		text-align: left;
		cursor: inherit;
	}

	.opened-head:hover {
		background: var(--ui-cancel-hover);
	}

	.opened-title {
		font-size: 14px;
	}

	.opened-dates {
		font-size: 11px;
		color: var(--ui-text-muted);
		flex: 1;
	}

	.fold-hint {
		font-size: 16px;
		color: var(--ui-text-muted);
	}

	.opened-body {
		padding: 4px 18px 16px;
		border-top: 1px solid var(--ui-divider);
	}

	.letter-text {
		font-size: 14px;
		line-height: 1.9;
		color: var(--ui-text-soft);
		white-space: pre-wrap;
		word-break: break-word;
		padding-top: 12px;
	}

	.opened-actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 10px;
	}

	.confirm-text {
		font-size: 14px;
		line-height: 1.7;
		color: var(--ui-text-soft);
	}

	@media (max-width: 600px) {
		.inner {
			padding: 32px 16px 80px;
		}
		.opened-head {
			flex-direction: column;
			gap: 4px;
		}
		.opened-card {
			position: relative;
		}
		.fold-hint {
			position: absolute;
			right: 16px;
			top: 16px;
		}
	}
</style>
