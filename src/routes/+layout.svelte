<script lang="ts">
	import '../app.css';
	import { page } from '$app/stores';
	import { isAdmin, userRole } from '$lib/stores/garden.js';
	import Toast from '$lib/components/ui/Toast.svelte';
	import type { LayoutData } from './$types.js';

	let { children, data }: { children: any; data: LayoutData } = $props();

	// Sync server-side auth state
	$effect(() => {
		isAdmin.set(data.isAdmin);
		userRole.set(data.role ?? null);
	});

	// ─── compass nav ───
	let compassOpen = $state(false);
	let compassEl: HTMLElement | undefined = $state();
	let compassBtn: HTMLButtonElement | undefined = $state();

	const reduceMotion =
		typeof window !== 'undefined' &&
		window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const hoverCapable =
		typeof window !== 'undefined' &&
		window.matchMedia('(hover: hover) and (pointer: fine)').matches;

	const links = $derived([
		{ href: '/', label: 'garden' },
		{ href: '/meadow', label: 'meadow' },
		{ href: '/observatory', label: 'observatory' },
		{ href: '/greenhouse', label: 'greenhouse' },
		...(data.isAdmin ? [{ href: '/mailbox', label: 'mailbox' }] : []),
		{ href: '/about', label: 'about' }
	]);

	function isCurrent(href: string): boolean {
		const path = $page.url.pathname;
		return href === '/' ? path === '/' : path === href || path.startsWith(href + '/');
	}

	// collapse on navigation
	$effect(() => {
		void $page.url.pathname;
		compassOpen = false;
	});

	function handleWindowClick(e: MouseEvent) {
		if (compassOpen && compassEl && !compassEl.contains(e.target as Node)) {
			compassOpen = false;
		}
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && compassOpen) {
			compassOpen = false;
			// Return focus somewhere deliberate — a link inside the menu may be
			// focused and is about to become visibility:hidden
			if (compassEl?.contains(document.activeElement)) {
				compassBtn?.focus();
			}
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>hikari.garden</title>
	<meta name="description" content="A garden of feelings, grown one day at a time." />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link href="https://fonts.googleapis.com/css2?family=Darumadrop+One&family=Mona+Sans:ital,wght@0,200..900;1,200..900&display=swap" rel="stylesheet" />
</svelte:head>

{@render children()}

<nav
	class="compass"
	class:open={compassOpen}
	class:no-motion={reduceMotion}
	bind:this={compassEl}
	aria-label="Site navigation"
	onpointerenter={() => {
		if (hoverCapable) compassOpen = true;
	}}
	onpointerleave={() => {
		if (hoverCapable) compassOpen = false;
	}}
>
	<!-- Button FIRST in DOM so Tab after opening reaches the links (the column
	     is reversed in CSS to keep the menu visually above the button) -->
	<button
		class="compass-btn"
		bind:this={compassBtn}
		aria-expanded={compassOpen}
		aria-controls="compass-links"
		aria-label={compassOpen ? 'close navigation' : 'open navigation'}
		onclick={() => (compassOpen = !compassOpen)}
	>
		<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<circle cx="12" cy="12" r="9" />
			<polygon points="14.5 9.5 13 13 9.5 14.5 11 11" fill="currentColor" stroke="none" />
		</svg>
		{#if data.isAdmin && data.readyLetters > 0 && !compassOpen}
			<span class="petal-badge on-btn" aria-hidden="true"></span>
		{/if}
	</button>
	<div class="compass-links" id="compass-links" aria-hidden={!compassOpen}>
		{#each links as link (link.href)}
			<a
				href={link.href}
				class="compass-link"
				class:current={isCurrent(link.href)}
				aria-current={isCurrent(link.href) ? 'page' : undefined}
				tabindex={compassOpen ? 0 : -1}
			>
				{link.label}
				{#if link.href === '/mailbox' && data.readyLetters > 0}
					<span class="petal-badge" title="letters waiting" aria-label="letters waiting"></span>
				{/if}
			</a>
		{/each}
	</div>
</nav>

<Toast />

<style>
	:global(*) {
		margin: 0;
		padding: 0;
		box-sizing: border-box;
	}

	:global(body) {
		font-family: 'Darumadrop One', cursive;
		overflow: hidden;
		/* Initial background set by inline script in app.html to match time of day */
		color: #333;
	}

	:global(::selection) {
		background: rgba(200, 200, 255, 0.3);
	}

	/* ─── compass ─── */
	.compass {
		position: fixed;
		bottom: 16px;
		left: 16px;
		z-index: 40;
		display: flex;
		/* Reversed: button is first in DOM (keyboard order) but sits at the
		   bottom, with the links opening upward above it */
		flex-direction: column-reverse;
		align-items: flex-start;
		gap: 8px;
	}

	.compass-btn {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 1px solid var(--ui-card-border, rgba(120, 120, 120, 0.2));
		background: var(--overlay-month-bg, rgba(255, 255, 255, 0.1));
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		color: var(--overlay-arrow, rgba(120, 120, 120, 0.7));
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		transition: background 0.2s ease, color 0.2s ease, transform 0.25s ease;
	}

	.compass-btn:hover,
	.compass.open .compass-btn {
		background: var(--overlay-arrow-hover-bg, rgba(120, 120, 120, 0.12));
		color: var(--overlay-arrow-hover, rgba(80, 80, 80, 0.9));
	}

	.compass.open .compass-btn {
		transform: rotate(45deg);
	}

	.compass-btn:focus-visible {
		outline: 2px solid var(--ui-accent, #50a8a0);
		outline-offset: 2px;
	}

	.compass-links {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px;
		border-radius: 14px;
		background: var(--ui-card, rgba(255, 255, 255, 0.9));
		border: 1px solid var(--ui-card-border, rgba(120, 120, 120, 0.15));
		box-shadow: var(--ui-shadow, 0 10px 30px rgba(0, 0, 0, 0.15));
		opacity: 0;
		transform: translateY(6px);
		visibility: hidden;
		pointer-events: none;
		transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s;
	}

	.compass.open .compass-links {
		opacity: 1;
		transform: translateY(0);
		visibility: visible;
		pointer-events: auto;
	}

	.compass.no-motion .compass-btn,
	.compass.no-motion .compass-links {
		transition: none;
	}

	.compass.no-motion.open .compass-btn {
		transform: none;
	}

	.compass-link {
		position: relative;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 6px 14px;
		border-radius: 8px;
		font-size: 13px;
		letter-spacing: 1px;
		text-decoration: none;
		color: var(--ui-text-soft, #888);
		transition: background 0.15s ease, color 0.15s ease;
	}

	.compass-link:hover {
		background: var(--ui-cancel-hover, rgba(120, 120, 120, 0.08));
		color: var(--ui-text, #444);
	}

	.compass-link:focus-visible {
		outline: 2px solid var(--ui-accent, #50a8a0);
		outline-offset: -2px;
	}

	.compass-link.current {
		color: var(--ui-accent, #50a8a0);
		background: var(--ui-tag, rgba(80, 168, 160, 0.1));
	}

	.petal-badge {
		width: 7px;
		height: 7px;
		border-radius: 60% 40% 55% 45% / 50% 60% 40% 50%;
		background: var(--ui-accent, #e0a0b0);
		box-shadow: 0 0 6px var(--ui-glow, rgba(224, 160, 176, 0.4));
		flex-shrink: 0;
	}

	.petal-badge.on-btn {
		position: absolute;
		top: 2px;
		right: 2px;
	}
</style>
