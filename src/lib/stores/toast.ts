/* toast — gentle transient messages.
 * toast('saved to the garden') / toast('something wilted', 'warn')
 * auto-dismisses after 4s, at most 3 stacked. */

import { writable, type Readable } from 'svelte/store';

export interface ToastItem {
	id: number;
	message: string;
	tone: 'soft' | 'warn';
}

const DURATION = 4000;
const MAX_STACK = 3;

let nextId = 0;
const store = writable<ToastItem[]>([]);

export const toasts: Readable<ToastItem[]> = { subscribe: store.subscribe };

export function toast(message: string, tone: 'soft' | 'warn' = 'soft') {
	const id = nextId++;
	store.update((items) => {
		const next = [...items, { id, message, tone }];
		return next.length > MAX_STACK ? next.slice(next.length - MAX_STACK) : next;
	});
	setTimeout(() => dismiss(id), DURATION);
}

export function dismiss(id: number) {
	store.update((items) => items.filter((t) => t.id !== id));
}
