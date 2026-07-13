import { Texture, BufferImageSource } from 'pixi.js';
import type { MoodVector, FlowerDNA } from '$lib/types.js';
import { generateFlowerDNA } from './FlowerDNA.js';
import { renderFlower, renderFlowerFrame } from './PixelArtRenderer.js';

/**
 * Bump whenever generateFlowerDNA / renderFlower / renderFlowerFrame change
 * their output for the same inputs — invalidates all cache keys.
 */
const DNA_VERSION = 1;
const ANIM_FRAMES = 4;
/** Max GPU textures held by the cache (~100 unique flowers x 4 frames) */
const MAX_TEXTURES = 400;
/** Bloom state is baked into the raster; bucket it so the key stays small */
const BLOOM_BUCKETS = 8;

let textureIdCounter = 0;

/** Shared, cache-owned render result. Treat all fields as read-only. */
export interface CachedFlowerTextures {
	/** Stable cache key — pass back to release() when the sprite is destroyed */
	key: string;
	/** One texture per animation frame. Owned by the cache — never destroy. */
	textures: Texture[];
	/** Raster dimensions in texture pixels (pre-scale) */
	width: number;
	height: number;
	/** First row (from top) containing a visible pixel — for label/hitbox placement */
	topPixelY: number;
}

interface CacheRecord extends CachedFlowerTextures {
	refCount: number;
}

function pixelsToTexture(pixels: Uint8ClampedArray, w: number, h: number): Texture {
	// Upload raw RGBA pixel data directly to WebGL via BufferImageSource
	// This bypasses HTMLCanvasElement entirely, avoiding canvas GC issues
	const buffer = new Uint8Array(pixels.length);
	buffer.set(pixels);
	const source = new BufferImageSource({
		resource: buffer,
		width: w,
		height: h,
		format: 'rgba8unorm',
		scaleMode: 'nearest',
		resolution: 1,
		label: `flower-tex-${textureIdCounter++}`,
		autoGenerateMipmaps: false
	});
	return new Texture({ source });
}

/**
 * Living-garden (entry dnaVersion >= 2) key extensions. When absent (or
 * dnaVersion < 2) the key is byte-identical to the historical v1 key.
 */
export interface V2KeyOptions {
	/** entry.dnaVersion — only >= 2 extends the key */
	dnaVersion?: number;
	/** cross-pollination partner's flowerSeed (0 / undefined = no hybrid) */
	hybridPartnerSeed?: number;
	/** entry.author === 'companion' — teal-shifted stem changes the raster */
	companion?: boolean;
}

function makeKey(
	mood: MoodVector,
	seed: number,
	dna: FlowerDNA,
	accentOverride?: string,
	v2?: V2KeyOptions
): string {
	// DNA is a pure function of (mood, seed [, accentOverride]); bloomState is
	// baked into the raster inside renderFlower, so bucket it defensively into
	// the key. The accent override changes the raster, so it must be keyed too —
	// keys WITHOUT an override are unchanged from v1.
	// For v2 entries the caller passes a dna whose bloomState is the growth-
	// scaled EFFECTIVE bloom, so bloomBucket doubles as the growth bucket: a
	// growing flower re-rasters at most BLOOM_BUCKETS (8) times over its life.
	const bloomBucket = Math.min(BLOOM_BUCKETS - 1, Math.floor(dna.bloomState * BLOOM_BUCKETS));
	const accent = accentOverride ? `|a${accentOverride.replace('#', '')}` : '';
	const base = `v${DNA_VERSION}|${seed}|${mood.joy},${mood.energy},${mood.tenderness},${mood.clarity},${mood.hope}|b${bloomBucket}${accent}`;
	if (!v2 || (v2.dnaVersion ?? 1) < 2) return base;
	return `${base}|d${v2.dnaVersion}|h${v2.hybridPartnerSeed ?? 0}|${v2.companion ? 'c' : 'o'}`;
}

/**
 * LRU cache mapping deterministic flower identity (mood + seed + dnaVersion)
 * to the 4 pre-baked animation-frame textures. Identical entries share one
 * set of GPU textures instead of each sprite uploading its own.
 *
 * Ownership: the cache owns every texture it hands out. Sprites must call
 * release(key) instead of destroying textures; eviction and clear() are the
 * only places textures are destroyed.
 */
export class FlowerTextureCache {
	/** Map iteration order doubles as LRU order (oldest first) */
	private records = new Map<string, CacheRecord>();

	/**
	 * Get (or render + upload) the shared textures for a flower.
	 * Pass a pre-generated DNA to avoid regenerating it; it must be the
	 * unmodified result of generateFlowerDNA(mood, seed, accentOverride).
	 * `accentOverride` is the entry's "color of the day" — it changes the
	 * baked accent pixels, so it becomes part of the cache key.
	 * `v2` extends the key for dnaVersion >= 2 entries (growth bucket rides
	 * on the dna's effective bloomState; hybrid partner + companion flag are
	 * keyed explicitly). Omit it for v1 entries — their keys must never change.
	 */
	acquire(
		mood: MoodVector,
		seed: number,
		dna?: FlowerDNA,
		accentOverride?: string,
		v2?: V2KeyOptions
	): CachedFlowerTextures {
		const resolvedDna = dna ?? generateFlowerDNA(mood, seed, accentOverride);
		const key = makeKey(mood, seed, resolvedDna, accentOverride, v2);

		const existing = this.records.get(key);
		if (existing) {
			// Refresh LRU position
			this.records.delete(key);
			this.records.set(key, existing);
			existing.refCount++;
			return existing;
		}

		const base = renderFlower(resolvedDna);
		const textures: Texture[] = [];
		for (let f = 0; f < ANIM_FRAMES; f++) {
			const frame = f === 0 ? base : renderFlowerFrame(base, f, seed);
			textures.push(pixelsToTexture(frame.pixels, frame.width, frame.height));
		}

		// Find the first row with a visible pixel (top of the flower)
		let topPixelY = 0;
		outer: for (let y = 0; y < base.height; y++) {
			for (let x = 0; x < base.width; x++) {
				if (base.pixels[(y * base.width + x) * 4 + 3] > 0) {
					topPixelY = y;
					break outer;
				}
			}
		}

		const record: CacheRecord = {
			key,
			textures,
			width: base.width,
			height: base.height,
			topPixelY,
			refCount: 1
		};
		this.records.set(key, record);
		this.evictIfNeeded();
		return record;
	}

	/** Drop one reference. Textures stay alive until LRU eviction or clear(). */
	release(key: string) {
		const record = this.records.get(key);
		if (record && record.refCount > 0) record.refCount--;
	}

	private evictIfNeeded() {
		let textureCount = this.records.size * ANIM_FRAMES;
		if (textureCount <= MAX_TEXTURES) return;

		// Evict least-recently-used unreferenced records first
		for (const [key, record] of this.records) {
			if (textureCount <= MAX_TEXTURES) break;
			if (record.refCount > 0) continue;
			for (const tex of record.textures) tex.destroy(true);
			record.textures.length = 0;
			this.records.delete(key);
			textureCount -= ANIM_FRAMES;
		}
	}

	/** Number of cached flower records (each holds ANIM_FRAMES textures) */
	get size(): number {
		return this.records.size;
	}

	/**
	 * Destroy ALL cached textures and reset the cache. Only call when no
	 * sprites reference cached textures (e.g. engine destroy).
	 */
	clear() {
		for (const record of this.records.values()) {
			for (const tex of record.textures) tex.destroy(true);
			record.textures.length = 0;
		}
		this.records.clear();
	}
}

/** Singleton shared by all FlowerSprites (and available for engine teardown) */
export const flowerTextureCache = new FlowerTextureCache();
