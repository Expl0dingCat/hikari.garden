import { Container, Sprite, Texture, Graphics, type Renderer } from 'pixi.js';
import type { JournalEntry, FlowerDNA } from '$lib/types.js';
import { generateFlowerDNA, getGrowthFactor, getMutation } from '$lib/generation/FlowerDNA.js';
import { mulberry32, hashString } from '$lib/generation/SeededRandom.js';
import { flowerTextureCache } from '$lib/generation/TextureCache.js';

const PIXEL_SCALE = 4;
const ANIM_FRAMES = 4;
const SPARKLE_COUNT = 8;
/** v2 aging threshold — flowers older than a year earn some character */
const AGED_DAYS = 365;
/** Gentle sepia deepen for aged v2 flowers (multiplied over the raster) */
const AGED_TINT = 0xe8e0d6;


interface Sparkle {
	angle: number;
	dist: number;
	speed: number;
	size: number;
	phase: number;
}

export class FlowerSprite {
	container: Container;
	entry: JournalEntry;
	dna: FlowerDNA;
	private sprite: Sprite;
	private sparkleGfx: Graphics;
	private textures: Texture[] = [];
	private textureCacheKey: string | null = null;
	private animPhase: number;
	private animSpeed: number;
	private hoverScale = 1;
	private targetHoverScale = 1;
	private isHovered = false;
	private growProgress = 1; // 0 = hidden, 1 = fully grown
	private growDelay = 0;
	private growStarted = false;
	private shrinking = false;
	private shrinkProgress = 0;
	private shrinkDelay = 0;
	private shrinkStarted = false;
	private sparkles: Sparkle[] = [];
	private sparkleAlpha = 0;
	/** Persistent aged lean in radians (±4°), 0 for v1 / young flowers */
	private ageLean = 0;
	/** Soft glow layer for the 'moonlit glow' mutation (v2 only) */
	private glowGfx: Graphics | null = null;

	/** Temporary scale multiplier used by MidnightBloom and TitleWave effects */
	bloomScale = 1;

	/** Night sleep factor — set by engine based on time of day (0 = awake, 1 = sleeping) */
	sleepFactor = 0;

	/** Global wind lean — set by engine's WindSystem */
	windLean = 0;

	/** Graphics layer for anniversary golden sparkles (created lazily) */
	anniversaryGfx: Graphics | null = null;

	// Bounds for manual hit testing (in world space, set after positioning)
	worldX = 0;
	worldY = 0;
	hitWidth = 0;
	hitHeight = 0;
	flowerHeight = 0;

	onClick: ((entry: JournalEntry) => void) | null = null;

	constructor(entry: JournalEntry, opts?: { hybridPartnerSeed?: number }) {
		this.entry = entry;
		// SACRED RULE: everything living (growth, hybrids, mutations, aging,
		// companion tint) gates on dnaVersion >= 2. v1 / missing version takes
		// the exact legacy path and renders pixel-identical forever.
		const version = entry.dnaVersion ?? 1;
		const isV2 = version >= 2;
		// "color of the day" tints only the accent gene; undefined leaves v1 DNA untouched
		const accentOverride = entry.color ?? undefined;
		const hybridPartnerSeed = isV2 ? (opts?.hybridPartnerSeed ?? 0) : 0;
		this.dna = isV2
			? generateFlowerDNA(entry.mood, entry.flowerSeed, accentOverride, {
					hybrid: hybridPartnerSeed ? { partnerSeed: hybridPartnerSeed } : undefined,
					author: entry.author
				})
			: generateFlowerDNA(entry.mood, entry.flowerSeed, accentOverride);
		this.container = new Container();

		// Random animation timing per flower (ensure positive values for negative seeds)
		this.animPhase = (((entry.flowerSeed % 1000) + 1000) % 1000) / 1000 * 100;
		this.animSpeed = 0.06 + (((entry.flowerSeed % 500) + 500) % 500) / 500 * 0.08;

		// GROWTH (v2): raster with the growth-scaled effective bloom. Computed
		// once at construction — sessions are short, so lazily re-checking the
		// bucket mid-session buys nothing; the next visit re-rasters at the new
		// bucket, and the shared bloom bucket caps a flower at 8 rasters total.
		let ageDays = 0;
		let renderDna = this.dna;
		if (isV2) {
			ageDays = (Date.now() - entry.createdAt) / 86400000;
			const growthFactor = getGrowthFactor(ageDays);
			if (growthFactor < 1) {
				renderDna = { ...this.dna, bloomState: this.dna.bloomState * growthFactor };
			}
		}

		// Fetch shared, pre-baked frame textures from the cache (rendered on
		// first acquire; identical mood+seed flowers share one texture set)
		const cached = flowerTextureCache.acquire(
			entry.mood,
			entry.flowerSeed,
			renderDna,
			accentOverride,
			isV2
				? { dnaVersion: version, hybridPartnerSeed, companion: entry.author === 'companion' }
				: undefined
		);
		this.textureCacheKey = cached.key;
		this.textures = cached.textures;

		this.sprite = new Sprite(this.textures[0]);
		this.sprite.scale.set(PIXEL_SCALE);
		this.sprite.anchor.set(0.5, 1);

		// AGING (v2, > ~1 year): transform-level character only — a persistent
		// seeded lean (±4°) and a very slight tint deepen. Never touches the
		// raster, so the cache key is unaffected.
		if (isV2 && ageDays > AGED_DAYS) {
			const arng = mulberry32(hashString(`age:${entry.flowerSeed}`));
			this.ageLean = ((arng() * 2 - 1) * 4 * Math.PI) / 180;
			this.sprite.tint = AGED_TINT;
		}

		// Height from bottom (anchor) to top visible pixel — cached alongside
		// the textures so identical flowers skip the pixel scan too
		this.flowerHeight = (cached.height - cached.topPixelY) * PIXEL_SCALE;

		this.hitWidth = cached.width * PIXEL_SCALE * 0.5;
		this.hitHeight = this.flowerHeight * 0.8;

		// Sparkle particles for hover indication
		this.sparkleGfx = new Graphics();
		for (let i = 0; i < SPARKLE_COUNT; i++) {
			this.sparkles.push({
				angle: (i / SPARKLE_COUNT) * Math.PI * 2,
				dist: 20 + Math.random() * 30,
				speed: 0.5 + Math.random() * 1.5,
				size: 2 + Math.random() * 2,
				phase: Math.random() * Math.PI * 2,
			});
		}

		this.sparkleGfx.visible = false;
		this.container.addChild(this.sparkleGfx);

		// RARITY (v2): 'moonlit glow' gets a soft additive halo behind the
		// flower head that pulses gently in update(). Raster untouched.
		if (isV2 && getMutation({ flowerSeed: entry.flowerSeed, dnaVersion: version })?.id === 'moonlit-glow') {
			const headRatio = Math.min(1, this.dna.stemHeight / 24);
			const glowY = -this.sprite.height * (0.25 + headRatio * 0.3);
			const radius = Math.max(16, this.flowerHeight * 0.35);
			this.glowGfx = new Graphics();
			this.glowGfx.circle(0, glowY, radius).fill({ color: 0xcfe8ff, alpha: 1 });
			this.glowGfx.blendMode = 'add';
			this.glowGfx.alpha = 0.1;
			this.container.addChild(this.glowGfx);
		}

		this.container.addChild(this.sprite);
	}

	setPosition(x: number, y: number) {
		this.worldX = x;
		this.worldY = y;
		this.container.position.set(x, y);
	}

	hitTest(wx: number, wy: number): boolean {
		const left = this.worldX - this.hitWidth / 2;
		// Anchor hitbox to actual visible flower, not the full sprite canvas
		const top = this.worldY - this.flowerHeight;
		const bottom = this.worldY;
		const hitTop = top + (this.flowerHeight - this.hitHeight) * 0.15;
		return wx >= left && wx <= left + this.hitWidth && wy >= hitTop && wy <= bottom;
	}

	setHover(hovered: boolean) {
		if (hovered === this.isHovered) return;
		this.isHovered = hovered;
		this.targetHoverScale = hovered ? 1.15 : 1;
	}

	/** Set up grow-in animation: starts hidden, grows after delay (seconds) */
	setGrowIn(delay: number) {
		this.growProgress = 0;
		this.growDelay = delay;
		this.growStarted = false;
		this.container.scale.set(0);
	}

	get isGrown(): boolean {
		return this.growProgress >= 1 && !this.shrinking;
	}

	/** Set up shrink-out animation: shrinks to 0 after delay (seconds) */
	setShrinkOut(delay: number) {
		this.shrinking = true;
		this.shrinkProgress = 0;
		this.shrinkDelay = delay;
		this.shrinkStarted = false;
	}

	get isShrunk(): boolean {
		return this.shrinking && this.shrinkProgress >= 1;
	}

	update(_dt: number) {
		this.hoverScale += (this.targetHoverScale - this.hoverScale) * 0.15;

		const time = performance.now() / 1000;

		// Shrink-out animation
		if (this.shrinking) {
			if (!this.shrinkStarted) {
				this.shrinkDelay -= _dt / 60;
				if (this.shrinkDelay <= 0) this.shrinkStarted = true;
				else return;
			}
			this.shrinkProgress = Math.min(1, this.shrinkProgress + 0.06);
			const t = 1 - this.shrinkProgress; // 1 → 0
			this.container.scale.set(t * t); // ease-in (accelerating shrink)
			return;
		}

		// Grow-in animation
		if (this.growProgress < 1) {
			if (!this.growStarted) {
				this.growDelay -= _dt / 60; // dt is in frames at 60fps
				if (this.growDelay <= 0) this.growStarted = true;
				else {
					this.container.scale.set(0);
					return;
				}
			}
			this.growProgress = Math.min(1, this.growProgress + 0.04);
			// Elastic ease-out
			const t = this.growProgress;
			const ease = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 0.5) : 1;
			this.container.scale.set(ease);
			return;
		}

		// Breathing — slower and subtler when sleeping
		const breathSpeed = 0.5 - this.sleepFactor * 0.25;
		const breathAmp = 0.018 - this.sleepFactor * 0.008;
		const breathe = 1 + Math.sin(time * breathSpeed + this.entry.flowerSeed * 0.7) * breathAmp;
		// Sleeping flowers gently close (scale down slightly based on bloom)
		const sleepScale = 1 - this.sleepFactor * this.dna.bloomState * 0.08;
		this.container.scale.set(this.hoverScale * breathe * this.bloomScale * sleepScale);

		// Sway + wind (+ the persistent aged lean, 0 for v1 / young flowers)
		const swayAmount = 0.02 * (1 - this.dna.stemCurve * 0.5);
		this.container.rotation =
			Math.sin(time * 0.8 + this.entry.flowerSeed) * swayAmount + this.windLean + this.ageLean;

		// Pixel animation frames (safe modulo to avoid negative indices)
		const rawFrame = (time * this.animSpeed + this.animPhase) % ANIM_FRAMES;
		const frameIdx = ((Math.floor(rawFrame) % ANIM_FRAMES) + ANIM_FRAMES) % ANIM_FRAMES;
		this.sprite.texture = this.textures[frameIdx];

		// Moonlit-glow mutation: soft halo pulse (v2 only; null otherwise)
		if (this.glowGfx) {
			this.glowGfx.alpha = 0.08 + 0.06 * (0.5 + 0.5 * Math.sin(time * 1.3 + this.animPhase));
		}

		// Sparkle hover effect — fade in/out
		const targetAlpha = this.isHovered ? 1 : 0;
		this.sparkleAlpha += (targetAlpha - this.sparkleAlpha) * 0.12;

		// Skip all Graphics work while sparkles are fully faded out
		if (this.sparkleAlpha <= 0.01) {
			if (this.sparkleGfx.visible) {
				this.sparkleGfx.clear();
				this.sparkleGfx.visible = false;
			}
			return;
		}

		this.sparkleGfx.clear();
		this.sparkleGfx.visible = true;
		// Center sparkles on the flower head — shorter stems = lower center
		const headRatio = Math.min(1, this.dna.stemHeight / 24);
		const centerY = -this.sprite.height * (0.25 + headRatio * 0.3);
		for (const sp of this.sparkles) {
			const a = sp.angle + time * sp.speed;
			const pulse = 0.5 + 0.5 * Math.sin(time * 3 + sp.phase);
			const r = sp.dist + Math.sin(time * 2 + sp.phase) * 6;
			const sx = Math.cos(a) * r;
			const sy = centerY + Math.sin(a) * r * 0.6;
			const size = sp.size * (0.5 + pulse * 0.5);
			const alpha = this.sparkleAlpha * (0.4 + pulse * 0.6);

			// Draw a small cross/star shape
			this.sparkleGfx.rect(sx - size, sy - 1, size * 2, 2);
			this.sparkleGfx.rect(sx - 1, sy - size, 2, size * 2);
			this.sparkleGfx.fill({ color: 0xffffff, alpha });
		}
	}

	/** Lazily create the anniversary sparkle graphics layer */
	ensureAnniversaryGfx() {
		if (this.anniversaryGfx) return;
		this.anniversaryGfx = new Graphics();
		this.container.addChild(this.anniversaryGfx);
	}

	forceTextureUpload(_renderer: Renderer) {
		// Force each texture source to mark itself as needing upload
		for (const tex of this.textures) {
			tex.source.update();
		}
	}

	destroy() {
		// Textures are shared and owned by the cache — release our reference
		// instead of destroying them (other sprites may still use them)
		if (this.textureCacheKey !== null) {
			flowerTextureCache.release(this.textureCacheKey);
			this.textureCacheKey = null;
		}
		this.textures = [];
		// children:true does NOT destroy textures — cache retains ownership
		this.container.destroy({ children: true });
	}
}
