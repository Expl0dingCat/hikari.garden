import type { Application, Container } from 'pixi.js';
import type { JournalEntry } from '$lib/types.js';
import type { Camera } from '../Camera.js';
import type { FlowerSprite } from '../FlowerSprite.js';
import type { TimeTheme } from '../TimeOfDay.js';
import type { EventBus, GardenEventMap } from './EventBus.js';

export type QualityTier = 'low' | 'medium' | 'high';

export const QUALITY_STORAGE_KEY = 'hikari-quality';

const QUALITY_RANK: Record<QualityTier, number> = { low: 0, medium: 1, high: 2 };

/** True when `current` meets or exceeds `min` (undefined min = always runs). */
export function qualityAtLeast(current: QualityTier, min: QualityTier | undefined): boolean {
	return QUALITY_RANK[current] >= QUALITY_RANK[min ?? 'low'];
}

/** Shared context handed to every system each frame. */
export interface EngineContext {
	app: Application;
	stage: Container;
	world: Container;
	camera: Camera;
	bus: EventBus<GardenEventMap>;
	getFlowers(): FlowerSprite[];
	/** Every entry in the garden, not just the loaded month/starred view. */
	getAllEntries(): JournalEntry[];
	getTheme(): TimeTheme;
	quality: QualityTier;
	screenW: number;
	screenH: number;
	ownerTimezone: string;
}

/** A pluggable engine system. Registered entries run in ascending `order`. */
export interface GardenSystem {
	name: string;
	order: number;
	/** Minimum quality tier required to run; omitted = runs on every tier. */
	minQuality?: QualityTier;
	init?(ctx: EngineContext): void;
	update(dt: number, ctx: EngineContext): void;
	resize?(w: number, h: number, ctx: EngineContext): void;
	destroy?(ctx: EngineContext): void;
}

/**
 * Auto-detect a quality tier from device signals.
 * Overridable via localStorage 'hikari-quality' ('low' | 'medium' | 'high').
 */
export function detectQuality(): QualityTier {
	if (typeof window === 'undefined') return 'medium';

	try {
		const stored = localStorage.getItem(QUALITY_STORAGE_KEY);
		if (stored === 'low' || stored === 'medium' || stored === 'high') return stored;
	} catch {
		// localStorage unavailable (private mode etc.) — fall through to detection
	}

	const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
	const cores = navigator.hardwareConcurrency || 4;
	const dpr = window.devicePixelRatio || 1;

	if (isMobile) return cores >= 6 && dpr <= 3 ? 'medium' : 'low';
	if (cores <= 2) return 'low';
	if (cores <= 4 || dpr > 2.5) return 'medium';
	return 'high';
}
