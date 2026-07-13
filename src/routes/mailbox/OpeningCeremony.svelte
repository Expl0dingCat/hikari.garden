<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import type { Letter } from '$lib/types.js';
	import Button from '$lib/components/ui/Button.svelte';
	import { toast } from '$lib/stores/toast.js';
	import { formatStamp } from './mailbox-utils.js';

	interface Props {
		letter: Letter;
		ownerTz: string;
		/** the letter was opened — hand the full letter back so the archive can show it */
		onopened: (opened: Letter) => void;
		/** ceremony ended without an opening (still sealed / error) */
		oncancel: () => void;
	}

	let { letter, ownerTz, onopened, oncancel }: Props = $props();

	const reduceMotion =
		typeof window !== 'undefined' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	// ceremony timeline: tremble (~1.2s) -> unfold (~0.9s) -> reading.
	// reduced motion skips straight to a simple fade once the body arrives.
	let stage = $state<'tremble' | 'unfold' | 'reading'>('tremble');
	let animationDone = $state(reduceMotion);
	let opened = $state<Letter | null>(null);
	let failed = $state(false);

	// the body lives only here, in component state, after the server releases it
	let bodyText = $derived(opened?.body ?? '');

	$effect(() => {
		if (animationDone && opened && stage !== 'reading') {
			stage = 'reading';
		}
	});

	onMount(() => {
		let unfoldTimer: ReturnType<typeof setTimeout> | undefined;
		let doneTimer: ReturnType<typeof setTimeout> | undefined;
		if (!reduceMotion) {
			unfoldTimer = setTimeout(() => {
				stage = 'unfold';
				doneTimer = setTimeout(() => {
					animationDone = true;
				}, 900);
			}, 1200);
		}
		void openLetter();
		return () => {
			clearTimeout(unfoldTimer);
			clearTimeout(doneTimer);
		};
	});

	async function openLetter() {
		try {
			const res = await fetch(`/api/letters/${letter.id}`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ action: 'open' })
			});
			if (res.status === 403) {
				// still sealed — the day hasn't arrived after all
				failed = true;
				toast('not yet — this one is still sealed.');
				oncancel();
				return;
			}
			if (!res.ok) {
				failed = true;
				toast('the envelope would not open — try again', 'warn');
				oncancel();
				return;
			}
			opened = (await res.json()) as Letter;
		} catch {
			failed = true;
			toast('the envelope would not open — try again', 'warn');
			oncancel();
		}
	}

	function keep() {
		if (opened) {
			onopened(opened);
		} else {
			oncancel();
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && !failed) {
			keep();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div
	class="ceremony"
	role="dialog"
	aria-modal="true"
	aria-label="opening a letter from your past"
	transition:fade={{ duration: reduceMotion ? 0 : 400 }}
>
	{#if stage !== 'reading'}
		<div class="envelope-scene" out:fade={{ duration: reduceMotion ? 0 : 300 }}>
			<div class="envelope" class:tremble={stage === 'tremble' && !reduceMotion}>
				<div class="flap" class:open={stage === 'unfold'}></div>
				<div class="pocket"></div>
			</div>
			<p class="hush">{opened || animationDone ? 'unfolding...' : 'listening...'}</p>
		</div>
	{:else}
		<div class="letter-page" in:fade={{ duration: reduceMotion ? 200 : 900 }}>
			<header>
				<p class="from">from you, {formatStamp(letter.createdAt, ownerTz)}</p>
				<div class="rule" aria-hidden="true"></div>
			</header>
			<div class="letter-body">{bodyText}</div>
			<footer>
				<Button variant="soft" onclick={keep}>keep</Button>
			</footer>
		</div>
	{/if}
</div>

<style>
	.ceremony {
		position: fixed;
		inset: 0;
		z-index: 300;
		background: rgba(8, 7, 18, 0.88);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		display: flex;
		align-items: center;
		justify-content: center;
		overflow-y: auto;
	}

	.envelope-scene {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 28px;
	}

	.envelope {
		position: relative;
		width: 130px;
		height: 88px;
	}

	.envelope.tremble {
		animation: tremble 0.32s ease-in-out infinite;
	}

	.pocket {
		position: absolute;
		inset: 0;
		border-radius: 8px;
		background: rgba(240, 234, 220, 0.92);
		box-shadow: 0 0 40px rgba(255, 240, 200, 0.25);
	}

	.flap {
		position: absolute;
		top: 0;
		left: 0;
		width: 0;
		height: 0;
		border-left: 65px solid transparent;
		border-right: 65px solid transparent;
		border-top: 52px solid rgba(222, 214, 196, 0.96);
		transform-origin: top center;
		transition: transform 0.9s cubic-bezier(0.3, 0, 0.2, 1);
		z-index: 1;
		filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.15));
	}

	.flap.open {
		transform: rotateX(180deg) translateY(1px);
	}

	.hush {
		font-size: 13px;
		letter-spacing: 2px;
		color: rgba(255, 250, 235, 0.55);
	}

	@keyframes tremble {
		0%,
		100% {
			transform: translate(0, 0) rotate(0deg);
		}
		25% {
			transform: translate(-1.5px, 0.5px) rotate(-0.8deg);
		}
		50% {
			transform: translate(1px, -0.5px) rotate(0.6deg);
		}
		75% {
			transform: translate(-0.5px, 1px) rotate(-0.4deg);
		}
	}

	.letter-page {
		width: min(560px, calc(100vw - 48px));
		margin: 48px 0;
		background: rgba(250, 246, 236, 0.97);
		border-radius: 16px;
		padding: 44px 40px 32px;
		box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5);
		display: flex;
		flex-direction: column;
		gap: 22px;
	}

	.from {
		font-size: 13px;
		letter-spacing: 1.5px;
		color: rgba(90, 75, 50, 0.7);
	}

	.rule {
		margin-top: 14px;
		height: 1px;
		background: rgba(120, 100, 60, 0.18);
	}

	.letter-body {
		font-size: 16px;
		line-height: 2;
		color: #453a26;
		white-space: pre-wrap;
		word-break: break-word;
	}

	footer {
		display: flex;
		justify-content: center;
		margin-top: 8px;
	}

	@media (max-width: 600px) {
		.letter-page {
			padding: 32px 24px 24px;
		}
	}
</style>
