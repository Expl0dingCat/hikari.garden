import { writable, derived } from 'svelte/store';
import type { JournalEntry } from '$lib/types.js';

export const entries = writable<JournalEntry[]>([]);
export const selectedFlower = writable<JournalEntry | null>(null);
export const isAdmin = writable(false);

/** Logged-in role — 'owner', 'companion' (someone dear), or null for visitors */
export const userRole = writable<'owner' | 'companion' | null>(null);

/** Owner and companion can both plant flowers; owner-only UI stays on isAdmin */
export const canPlant = derived(userRole, ($role) => $role !== null);

/** Current month view in YYYY-MM format */
export const currentMonth = writable<string>(new Date().toISOString().slice(0, 7));

/** Special month key for the starred/favourites garden */
export const STARRED_MONTH = '__starred__';

/** Entries filtered to the current month, or starred entries */
export const monthEntries = derived(
	[entries, currentMonth],
	([$entries, $currentMonth]) =>
		$currentMonth === STARRED_MONTH
			? $entries.filter((e) => e.isStarred)
			: $entries.filter((e) => e.date.startsWith($currentMonth))
);

/** All unique months that have entries, sorted ascending */
export const availableMonths = derived(entries, ($entries) => {
	const months = new Set($entries.map((e) => e.date.slice(0, 7)));
	return [...months].sort();
});

/** Custom cursor CSS values, set by GardenEngine after init */
export const cursorDefault = writable<string>('');
export const cursorPointer = writable<string>('');

/** Increment to trigger title wave easter egg */
export const titleWaveTrigger = writable(0);

/** Pending deep link flower ID — GardenCanvas will center on this flower after load */
export const pendingDeepLink = writable<string | null>(null);
