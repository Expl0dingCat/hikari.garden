import { Container, Graphics } from 'pixi.js';
import type { EngineContext, GardenSystem, QualityTier } from '../core/GardenSystem.js';
import { qualityAtLeast } from '../core/GardenSystem.js';
import type { TimePhase } from '../TimeOfDay.js';
import { hashString, mulberry32 } from '$lib/generation/SeededRandom.js';

/** Matches the flower raster scale. */
const PX = 4;

/** Ripples and star twinkles only run at this tier or above. */
const EFFECTS_MIN: QualityTier = 'medium';

/** Water bands per time-of-day phase: [shore, mid, deep]. */
const WATER: Record<TimePhase, [number, number, number]> = {
	dawn: [0xf7c9a8, 0xd99a8f, 0xb87a86],
	day: [0xa8d8e0, 0x7ab8cc, 0x5a98b8],
	dusk: [0xb08ac8, 0x7a6ab8, 0x5a54a0],
	night: [0x2a3a58, 0x1e2c48, 0x16223a]
};

const RIM: Record<TimePhase, number> = {
	dawn: 0x9a7a58,
	day: 0x6b8a5a,
	dusk: 0x5a4a70,
	night: 0x101a2e
};

interface Ripple {
	x: number; // local px
	y: number;
	age: number; // seconds
	life: number;
}

/**
 * A small elliptical pixel pond. Banded water colors follow the time-of-day
 * theme; on medium+ quality, slow ripple rings drift outward every few
 * seconds and at night a handful of star reflections twinkle on the surface.
 *
 * Pure system: the integrator adds `container` to world space and calls
 * `setPosition()` / `setSize()` once data loads.
 */
export class Pond implements GardenSystem {
	readonly name = 'pond';
	order = 0;

	/** World-space root; integrator adds this to the world container. */
	readonly container: Container;

	private readonly water: Graphics;
	private readonly overlay: Graphics;

	private w = 0;
	private h = 0;
	private drawnPhase: TimePhase | null = null;
	private time = 0;
	private ripples: Ripple[] = [];
	private nextRipple = 0;
	private readonly rng: () => number;
	/** Star reflection anchors as fractions of the pond radii. */
	private readonly stars: { fx: number; fy: number; phase: number }[] = [];

	constructor() {
		this.container = new Container();
		this.container.visible = false;
		this.water = new Graphics();
		this.overlay = new Graphics();
		this.container.addChild(this.water);
		this.container.addChild(this.overlay);
		this.rng = mulberry32(hashString('garden-pond'));
		const starCount = 2 + Math.floor(this.rng() * 2); // 2-3
		for (let i = 0; i < starCount; i++) {
			this.stars.push({
				fx: (this.rng() - 0.5) * 1.1,
				fy: (this.rng() - 0.5) * 1.1,
				phase: this.rng() * Math.PI * 2
			});
		}
		this.nextRipple = 2 + this.rng() * 3;
	}

	/** World position of the pond center. Depth-sorts just above its own top bank. */
	setPosition(x: number, y: number): void {
		this.container.position.set(x, y);
		// Flowers sort by their base y; the pond lies flat, so sort by its top edge
		// so anything standing below the near bank draws over the water.
		this.container.zIndex = y - this.h / 2;
	}

	/** Pond width in world px; height follows a squashed 2:1-ish ellipse. */
	setSize(w: number): void {
		this.w = Math.max(PX * 10, Math.round(w / PX) * PX);
		this.h = Math.round((this.w * 0.55) / PX) * PX;
		this.drawnPhase = null; // force a redraw with the new size
		this.container.visible = true;
		this.container.zIndex = this.container.position.y - this.h / 2;
	}

	update(dt: number, ctx: EngineContext): void {
		if (!this.container.visible || this.w === 0) return;
		const seconds = dt / 60;
		this.time += seconds;

		const theme = ctx.getTheme();
		if (theme.phase !== this.drawnPhase) {
			this.drawnPhase = theme.phase;
			this.drawWater(theme.phase);
		}

		this.overlay.clear();
		if (!qualityAtLeast(ctx.quality, EFFECTS_MIN)) {
			this.ripples = [];
			return;
		}

		this.updateRipples(seconds, theme.phase);
		if (theme.phase === 'night') this.drawStars();
	}

	destroy(): void {
		this.ripples = [];
		this.container.destroy({ children: true });
	}

	/** Chunky elliptical bands: rim, shore water, mid water, deep center. */
	private drawWater(phase: TimePhase): void {
		const g = this.water;
		g.clear();
		const [shore, mid, deep] = WATER[phase];
		const rx = this.w / 2;
		const ry = this.h / 2;

		// Painted as horizontal pixel rows so the edge stays chunky
		const rows = Math.floor(ry / PX);
		for (let i = -rows; i <= rows; i++) {
			const cy = i * PX;
			const t = Math.abs(cy) / ry;
			if (t >= 1) continue;
			const halfW = Math.floor((rx * Math.sqrt(1 - t * t)) / PX) * PX;
			if (halfW < PX) continue;

			// Rim pixels bookend each row
			g.rect(-halfW - PX, cy, PX, PX);
			g.rect(halfW, cy, PX, PX);
			g.fill({ color: RIM[phase] });

			// Water bands nest by how deep into the ellipse this row's edge sits
			for (let x = -halfW; x < halfW; x += PX) {
				const nx = (x + PX / 2) / rx;
				const nyv = cy / ry;
				const d = Math.sqrt(nx * nx + nyv * nyv); // 0 center → 1 edge
				const color = d > 0.78 ? shore : d > 0.45 ? mid : deep;
				g.rect(x, cy, PX, PX);
				g.fill({ color });
			}
		}
	}

	private updateRipples(seconds: number, phase: TimePhase): void {
		this.nextRipple -= seconds;
		if (this.nextRipple <= 0) {
			this.nextRipple = 3 + this.rng() * 4; // every ~3-7s
			this.ripples.push({
				x: (this.rng() - 0.5) * this.w * 0.5,
				y: (this.rng() - 0.5) * this.h * 0.5,
				age: 0,
				life: 2.5 + this.rng() * 1.5
			});
		}

		const rippleColor = phase === 'night' ? 0x8ab0d8 : 0xffffff;
		for (let i = this.ripples.length - 1; i >= 0; i--) {
			const r = this.ripples[i];
			r.age += seconds;
			if (r.age >= r.life) {
				this.ripples.splice(i, 1);
				continue;
			}
			const p = r.age / r.life;
			const radius = PX * 1.5 + p * PX * 6;
			// Squashed ring to match the water plane
			this.overlay.ellipse(r.x, r.y, radius, radius * 0.55);
			this.overlay.stroke({ color: rippleColor, alpha: (1 - p) * 0.35, width: 1.5 });
		}
	}

	private drawStars(): void {
		const rx = this.w / 2;
		const ry = this.h / 2;
		for (let i = 0; i < this.stars.length; i++) {
			const s = this.stars[i];
			const twinkle = 0.5 + 0.5 * Math.sin(this.time * 1.3 + s.phase);
			const x = Math.round((s.fx * rx * 0.8) / PX) * PX;
			const y = Math.round((s.fy * ry * 0.8) / PX) * PX;
			this.overlay.rect(x, y, PX, PX);
			this.overlay.fill({ color: 0xeef4ff, alpha: 0.25 + twinkle * 0.55 });
			if (twinkle > 0.7) {
				// A brief cross-sparkle at the twinkle peak
				this.overlay.rect(x - PX, y, PX, PX);
				this.overlay.rect(x + PX, y, PX, PX);
				this.overlay.fill({ color: 0xeef4ff, alpha: (twinkle - 0.7) * 0.8 });
			}
		}
	}
}
