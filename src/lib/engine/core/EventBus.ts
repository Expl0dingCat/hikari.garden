/**
 * Minimal typed pub/sub bus for engine-wide events.
 * Dependency-free: payloads use only primitives so this file imports nothing.
 */

/** All events the garden engine emits, with their payload shapes. */
export interface GardenEventMap {
	'flowers:loaded': { count: number };
	'flower:planted': { entryId: string };
	'month:transition': { entryCount: number };
	'milestone': { milestone: number; total: number };
	'konami': undefined;
	'title-wave': undefined;
	'theme:changed': { bgColor: number; particleColor: string; ambientAlpha: number };
	'weather:changed': { condition: string };
	'echo:visit': { entryId: string };
	'quality:changed': { tier: 'low' | 'medium' | 'high' };
}

export type EventHandler<P> = (payload: P) => void;

type EventKey<M> = Extract<keyof M, string>;

export class EventBus<M = GardenEventMap> {
	private listeners = new Map<EventKey<M>, Set<EventHandler<never>>>();

	/** Subscribe. Returns an unsubscribe function. */
	on<K extends EventKey<M>>(event: K, handler: EventHandler<M[K]>): () => void {
		let set = this.listeners.get(event);
		if (!set) {
			set = new Set();
			this.listeners.set(event, set);
		}
		set.add(handler as EventHandler<never>);
		return () => this.off(event, handler);
	}

	off<K extends EventKey<M>>(event: K, handler: EventHandler<M[K]>): void {
		this.listeners.get(event)?.delete(handler as EventHandler<never>);
	}

	/** Emit an event. The payload argument is optional only for events typed `undefined`. */
	emit<K extends EventKey<M>>(
		event: K,
		...args: undefined extends M[K] ? [payload?: M[K]] : [payload: M[K]]
	): void {
		const set = this.listeners.get(event);
		if (!set || set.size === 0) return;
		const payload = args[0] as M[K];
		// Copy so handlers that unsubscribe during dispatch don't skip others
		for (const handler of [...set]) {
			(handler as EventHandler<M[K]>)(payload);
		}
	}

	/** Drop every listener (used on engine destroy). */
	clear(): void {
		this.listeners.clear();
	}
}
