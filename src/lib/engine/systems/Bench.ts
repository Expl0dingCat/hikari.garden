import { Container, Graphics } from 'pixi.js';
import type { EngineContext, GardenSystem, QualityTier } from '../core/GardenSystem.js';
import { qualityAtLeast } from '../core/GardenSystem.js';
import { hashString, mulberry32 } from '$lib/generation/SeededRandom.js';

/** Matches the flower raster scale. */
const PX = 4;

/** The little visitor only appears at this tier or above. */
const VISITOR_MIN: QualityTier = 'medium';

/** Seconds the visitor circles the bench. */
const VISIT_SECONDS = 8;

const WOOD = 0x9a7048;
const WOOD_DARK = 0x7a5638;
const WOOD_LIGHT = 0xb08858;

/**
 * A small wooden pixel bench. Mostly still — every 90-200 seconds a tiny
 * visitor loops around it for about eight seconds: a butterfly by day,
 * a firefly after dark (picked from the current theme when it arrives).
 *
 * Pure system: the integrator adds `container` to world space and calls
 * `setPosition()` once data loads.
 */
export class Bench implements GardenSystem {
	readonly name = 'bench';
	order = 0;

	/** World-space root; integrator adds this to the world container. */
	readonly container: Container;

	private readonly wood: Graphics;
	private readonly visitor: Graphics;

	private time = 0;
	private nextVisit: number;
	private visiting = false;
	private visitT = 0; // seconds into the current visit
	private visitorKind: 'butterfly' | 'firefly' = 'butterfly';
	private readonly rng: () => number;

	constructor() {
		this.container = new Container();
		this.container.visible = false;
		this.wood = new Graphics();
		this.visitor = new Graphics();
		this.container.addChild(this.wood);
		this.container.addChild(this.visitor);
		this.rng = mulberry32(hashString('garden-bench'));
		this.drawBench();
		this.nextVisit = 90 + this.rng() * 110; // 90-200s
	}

	/** World position of the bench base. zIndex follows y like flowers do. */
	setPosition(x: number, y: number): void {
		this.container.position.set(x, y);
		this.container.zIndex = y;
		this.container.visible = true;
	}

	update(dt: number, ctx: EngineContext): void {
		if (!this.container.visible) return;
		const seconds = dt / 60;
		this.time += seconds;

		if (!qualityAtLeast(ctx.quality, VISITOR_MIN)) {
			if (this.visiting) this.endVisit();
			return;
		}

		if (!this.visiting) {
			this.nextVisit -= seconds;
			if (this.nextVisit <= 0) {
				this.visiting = true;
				this.visitT = 0;
				const phase = ctx.getTheme().phase;
				this.visitorKind = phase === 'night' || phase === 'dusk' ? 'firefly' : 'butterfly';
			}
			return;
		}

		this.visitT += seconds;
		if (this.visitT >= VISIT_SECONDS) {
			this.endVisit();
			return;
		}
		this.drawVisitor();
	}

	destroy(): void {
		this.container.destroy({ children: true });
	}

	private endVisit(): void {
		this.visiting = false;
		this.visitor.clear();
		this.nextVisit = 90 + this.rng() * 110; // 90-200s until the next one
	}

	/** One chunky pixel on the PX grid; (0,0) is the ground line, y grows up. */
	private px(g: Graphics, gx: number, gy: number, color: number): void {
		g.rect(gx * PX, -(gy + 1) * PX, PX, PX);
		g.fill({ color });
	}

	private drawBench(): void {
		const g = this.wood;
		g.clear();
		// Legs
		for (let y = 0; y < 2; y++) {
			this.px(g, -4, y, WOOD_DARK);
			this.px(g, 3, y, WOOD_DARK);
		}
		// Seat: two planks with a lighter top edge
		for (let x = -5; x <= 4; x++) {
			this.px(g, x, 2, WOOD);
			this.px(g, x, 3, x % 3 === 0 ? WOOD_LIGHT : WOOD);
		}
		// Backrest posts + two slats
		for (let y = 4; y < 7; y++) {
			this.px(g, -4, y, WOOD_DARK);
			this.px(g, 3, y, WOOD_DARK);
		}
		for (let x = -5; x <= 4; x++) {
			this.px(g, x, 5, WOOD);
			this.px(g, x, 7, WOOD_LIGHT);
		}
	}

	/** A lazy figure-eight loop around and over the bench. */
	private drawVisitor(): void {
		const g = this.visitor;
		g.clear();

		const p = this.visitT / VISIT_SECONDS; // 0..1
		// Fade in for the first second, out over the last
		const fade = Math.min(1, this.visitT, VISIT_SECONDS - this.visitT);

		const a = p * Math.PI * 2 * 1.5; // 1.5 loops per visit
		const x = Math.sin(a) * PX * 9;
		const y = -PX * 6 + Math.sin(a * 2) * PX * 3 + Math.sin(this.time * 5) * PX * 0.4;

		if (this.visitorKind === 'butterfly') {
			// Wing flap: alternate wide/folded wings
			const flap = Math.sin(this.time * 14) > 0;
			g.rect(x, y, PX, PX);
			g.fill({ color: 0x5a4a3a, alpha: fade });
			const wing = 0xf0b8d0;
			if (flap) {
				g.rect(x - PX, y, PX, PX);
				g.rect(x + PX, y, PX, PX);
			} else {
				g.rect(x - PX, y - PX, PX, PX);
				g.rect(x + PX, y - PX, PX, PX);
			}
			g.fill({ color: wing, alpha: fade * 0.9 });
		} else {
			// Firefly: a single pixel with a pulsing halo
			const pulse = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 2.2));
			g.circle(x + PX / 2, y + PX / 2, PX * 1.8 * pulse);
			g.fill({ color: 0xd8f0a0, alpha: fade * 0.2 * pulse });
			g.rect(x, y, PX, PX);
			g.fill({ color: 0xeaffb0, alpha: fade * (0.5 + 0.5 * pulse) });
		}
	}
}
