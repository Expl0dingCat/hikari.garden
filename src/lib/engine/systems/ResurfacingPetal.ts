import { Circle, Graphics } from 'pixi.js';
import type { FederatedPointerEvent } from 'pixi.js';
import type { EngineContext, GardenSystem, QualityTier } from '../core/GardenSystem.js';
import { generateFlowerDNA } from '$lib/generation/FlowerDNA.js';
import { hashString, mulberry32 } from '$lib/generation/SeededRandom.js';

/** Seconds for the petal to cross the whole viewport. */
const CROSSING_SECONDS = 14;
/** Seconds the glimmer plays before the echo callback fires. */
const GLIMMER_SECONDS = 0.8;

/**
 * A memory echo: at most once per page visit, after 45-90s (seeded by the
 * owner's day so it feels organic), if the garden holds flowers from before
 * the current month, one petal tinted from an old flower's DNA drifts slowly
 * across the screen. Clicking it glimmers, then surfaces that entry.
 */
export class ResurfacingPetal implements GardenSystem {
	readonly name = 'resurfacingPetal';
	readonly order: number;
	readonly minQuality: QualityTier = 'medium';
	readonly gfx: Graphics;

	/** Wired by the engine — receives the echoed entry's id after the glimmer. */
	onEchoClick: ((entryId: string) => void) | null = null;

	private delaySeconds = 60;
	private waited = 0;
	private spawnAttempted = false;
	private drifting = false;
	private glimmering = false;
	private driftT = 0; // 0..1 across the viewport
	private glimmerT = 0; // seconds into the glimmer
	private time = 0; // seconds since drift start (sway phase)
	private yFraction = 0.35;
	private swayPhase = 0;
	private tint = 0xffb3ba;
	private entryId: string | null = null;
	private canvas: HTMLCanvasElement | null = null;

	constructor(order: number) {
		this.order = order;
		this.gfx = new Graphics();
	}

	init(ctx: EngineContext): void {
		// Seed by the owner's calendar day — same day, same quiet timing
		const dayStr = new Date().toLocaleDateString('en-CA', { timeZone: ctx.ownerTimezone });
		const rng = mulberry32(hashString('echo-' + dayStr));
		this.delaySeconds = 45 + rng() * 45;
		this.yFraction = 0.22 + rng() * 0.4;
		this.swayPhase = rng() * Math.PI * 2;

		// Inert until a petal actually drifts — otherwise an invisible 18px
		// hotspot sits at the stage origin showing a pointer cursor
		this.gfx.eventMode = 'none';
		this.gfx.cursor = 'pointer';
		this.gfx.hitArea = new Circle(0, 0, 18);
		this.gfx.on('pointerdown', this.handlePointerDown);
		this.canvas = ctx.app.canvas as HTMLCanvasElement;
		ctx.stage.addChild(this.gfx);
	}

	private handlePointerDown = (e: FederatedPointerEvent): void => {
		if (!this.drifting || this.glimmering) return;
		e.stopPropagation();
		// The engine's flower hit-test is a RAW canvas 'click' listener, which
		// Pixi's federated stopPropagation cannot reach — swallow the upcoming
		// click at capture phase so one tap doesn't also open the flower (or
		// splash a ripple) underneath the petal.
		if (this.canvas) {
			const canvas = this.canvas;
			const swallow = (ev: MouseEvent) => ev.stopImmediatePropagation();
			canvas.addEventListener('click', swallow, { capture: true, once: true });
			// If no click follows (pointer released off-canvas), don't let the
			// one-shot listener eat an unrelated later click
			setTimeout(() => canvas.removeEventListener('click', swallow, { capture: true }), 500);
		}
		this.glimmering = true;
		this.glimmerT = 0;
	};

	update(dt: number, ctx: EngineContext): void {
		const seconds = dt / 60;

		if (this.glimmering) {
			this.glimmerT += seconds;
			if (this.glimmerT >= GLIMMER_SECONDS) {
				const id = this.entryId;
				this.finish();
				if (id) this.onEchoClick?.(id);
				return;
			}
			this.drawGlimmer();
			return;
		}

		if (this.drifting) {
			this.time += seconds;
			this.driftT += seconds / CROSSING_SECONDS;
			if (this.driftT >= 1) {
				this.finish();
				return;
			}
			// Slow crossing with a wind-like sway layered on a gentle sine drift
			const wind = Math.sin(this.time * 0.4) * 10;
			const x = -30 + this.driftT * (ctx.screenW + 60) + wind;
			const y =
				this.yFraction * ctx.screenH +
				Math.sin(this.time * 0.8 + this.swayPhase) * 16 +
				Math.sin(this.time * 0.23 + this.swayPhase * 2) * 26;
			this.gfx.position.set(x, y);
			this.gfx.rotation = Math.sin(this.time * 0.6 + this.swayPhase) * 0.5;
			this.drawPetal(1);
			return;
		}

		if (this.spawnAttempted) return;
		this.waited += seconds;
		if (this.waited < this.delaySeconds) return;

		// Once per page visit, whether or not an old flower exists right now
		this.spawnAttempted = true;

		const monthStart =
			new Date().toLocaleDateString('en-CA', { timeZone: ctx.ownerTimezone }).slice(0, 7) + '-01';
		// Pick from EVERY entry, not just the loaded view — on the default
		// current-month view no loaded flower predates this month, which would
		// otherwise make the petal unreachable on the primary screen. Clicking
		// an unloaded echo falls back to the engine's echo:visit navigation.
		const oldEntries = ctx.getAllEntries().filter((e) => e.date < monthStart);
		if (oldEntries.length === 0) return;

		const chosen = oldEntries[Math.floor(Math.random() * oldEntries.length)];
		const dna = generateFlowerDNA(chosen.mood, chosen.flowerSeed);
		const parsed = parseInt(dna.petalColors[0].slice(1), 16);
		if (!isNaN(parsed)) this.tint = parsed;
		this.entryId = chosen.id;
		this.drifting = true;
		this.driftT = 0;
		this.time = 0;
		this.gfx.eventMode = 'static';
	}

	/** A single soft petal (teardrop-ish ellipse with a pale heart). */
	private drawPetal(alpha: number): void {
		this.gfx.clear();
		this.gfx.ellipse(0, 0, 4.5, 8);
		this.gfx.fill({ color: this.tint, alpha: 0.85 * alpha });
		this.gfx.ellipse(0, -1.5, 2, 3.5);
		this.gfx.fill({ color: 0xffffff, alpha: 0.25 * alpha });
	}

	private drawGlimmer(): void {
		const p = this.glimmerT / GLIMMER_SECONDS;
		const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 6);
		this.drawPetal(1 - p * 0.4);
		// Expanding soft ring + brightening halo
		this.gfx.circle(0, 0, 6 + p * 22);
		this.gfx.stroke({ color: 0xffffff, alpha: (1 - p) * 0.5, width: 1.5 });
		this.gfx.circle(0, 0, 4 + pulse * 4);
		this.gfx.fill({ color: 0xffffff, alpha: (1 - p) * 0.3 });
	}

	/** The petal has crossed, glimmered, or the engine is shutting down. */
	private finish(): void {
		this.drifting = false;
		this.glimmering = false;
		this.entryId = null;
		this.gfx.clear();
		this.gfx.eventMode = 'none';
	}

	destroy(): void {
		this.gfx.removeAllListeners();
		this.gfx.destroy();
	}
}
