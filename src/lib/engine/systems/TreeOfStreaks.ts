import { Container, Graphics } from 'pixi.js';
import type { EngineContext, GardenSystem } from '../core/GardenSystem.js';
import { hashString, mulberry32 } from '$lib/generation/SeededRandom.js';

/** Matches the flower raster scale so tree pixels feel like they belong. */
const PX = 4;

type TreeStage = 'sprout' | 'sapling' | 'young' | 'grown' | 'ancient';

function stageFor(days: number): TreeStage {
	if (days >= 60) return 'ancient';
	if (days >= 21) return 'grown';
	if (days >= 7) return 'young';
	if (days >= 3) return 'sapling';
	return 'sprout';
}

/** Sway amplitude (radians) per stage — bigger trees barely move. */
const SWAY: Record<TreeStage, number> = {
	sprout: 0.06,
	sapling: 0.045,
	young: 0.03,
	grown: 0.02,
	ancient: 0.012
};

const TRUNK = 0x6b4a32;
const TRUNK_DARK = 0x543a26;
const LEAF = 0x4e8560;
const LEAF_LIGHT = 0x6b9970;
const LEAF_DARK = 0x3d6b4e;
const LANTERN_BODY = 0xc46a3a;
const LANTERN_LIGHT = 0xffd98a;

/**
 * A little tree that grows with the owner's journaling streak.
 * Five stages from sprout to ancient; the ancient tree carries two
 * tiny paper lanterns that glow after dusk. Sways gently on its own.
 *
 * Pure system: the integrator adds `container` to world space and calls
 * `setStreak()` / `setPosition()` once data loads.
 */
export class TreeOfStreaks implements GardenSystem {
	readonly name = 'treeOfStreaks';
	order = 0;

	/** World-space root; integrator adds this to the world container. */
	readonly container: Container;

	/** Pivots at the trunk base so sway rocks the whole tree naturally. */
	private readonly sway: Container;
	private readonly body: Graphics;
	private readonly lanternGlow: Graphics;

	private streakDays = 0;
	private stage: TreeStage | null = null;
	private time = 0;
	private swayPhase: number;
	/** Lantern anchor points in local pixels, filled when ancient stage builds. */
	private lanterns: { x: number; y: number }[] = [];

	constructor() {
		this.container = new Container();
		this.container.visible = false;
		this.sway = new Container();
		this.body = new Graphics();
		this.lanternGlow = new Graphics();
		this.sway.addChild(this.body);
		this.sway.addChild(this.lanternGlow);
		this.container.addChild(this.sway);
		this.swayPhase = mulberry32(hashString('tree-of-streaks'))() * Math.PI * 2;
	}

	/** Integrator calls after entries load. Rebuilds only when the stage changes. */
	setStreak(days: number): void {
		this.streakDays = Math.max(0, Math.floor(days));
		const next = stageFor(this.streakDays);
		if (next !== this.stage) {
			this.stage = next;
			this.rebuild();
		}
		this.container.visible = true;
	}

	/** World position of the trunk base. zIndex follows y like flowers do. */
	setPosition(x: number, y: number): void {
		this.container.position.set(x, y);
		this.container.zIndex = y;
	}

	update(dt: number, ctx: EngineContext): void {
		if (!this.container.visible || !this.stage) return;
		this.time += dt / 60;

		// Gentle self-sway around the base, amplitude by stage
		const amp = SWAY[this.stage];
		this.sway.rotation =
			Math.sin(this.time * 0.7 + this.swayPhase) * amp +
			Math.sin(this.time * 0.23 + this.swayPhase * 2) * amp * 0.4;

		// Lantern glow only exists on the ancient tree, and only after dark
		if (this.lanterns.length > 0) {
			this.lanternGlow.clear();
			const glow = ctx.getTheme().flowerGlow; // 0 by day, ~0.7 at night
			if (glow > 0.05) {
				for (let i = 0; i < this.lanterns.length; i++) {
					const l = this.lanterns[i];
					const pulse = 0.75 + 0.25 * Math.sin(this.time * 1.6 + i * 2.4);
					this.lanternGlow.circle(l.x + PX / 2, l.y + PX, PX * 2.4 * pulse);
					this.lanternGlow.fill({ color: LANTERN_LIGHT, alpha: glow * 0.35 * pulse });
					this.lanternGlow.rect(l.x, l.y + PX * 0.5, PX, PX);
					this.lanternGlow.fill({ color: LANTERN_LIGHT, alpha: glow * pulse });
				}
			}
		}
	}

	destroy(): void {
		this.container.destroy({ children: true });
	}

	/** One chunky pixel on the PX grid; (0,0) is the trunk base, y grows up. */
	private px(g: Graphics, gx: number, gy: number, color: number, alpha = 1): void {
		g.rect(gx * PX, -(gy + 1) * PX, PX, PX);
		g.fill({ color, alpha });
	}

	/** Filled pixel disc for canopies. */
	private blob(g: Graphics, cx: number, cy: number, r: number, color: number, rng: () => number): void {
		for (let gx = cx - r; gx <= cx + r; gx++) {
			for (let gy = cy - r; gy <= cy + r; gy++) {
				const dx = gx - cx;
				const dy = gy - cy;
				if (dx * dx + dy * dy > r * r + 0.5) continue;
				// Ragged edge + light dappling, deterministic via the seeded rng
				const edge = dx * dx + dy * dy > (r - 0.8) * (r - 0.8);
				if (edge && rng() < 0.3) continue;
				const c = rng() < 0.18 ? LEAF_LIGHT : rng() < 0.22 ? LEAF_DARK : LEAF;
				this.px(g, gx, gy, c);
			}
		}
	}

	private rebuild(): void {
		const g = this.body;
		g.clear();
		this.lanternGlow.clear();
		this.lanterns = [];
		const rng = mulberry32(hashString('tree-stage-' + this.stage));

		switch (this.stage) {
			case 'sprout': {
				// Two leaves on a 2px stem
				this.px(g, 0, 0, TRUNK_DARK);
				this.px(g, 0, 1, TRUNK);
				this.px(g, -1, 2, LEAF_LIGHT);
				this.px(g, 1, 2, LEAF);
				break;
			}
			case 'sapling': {
				for (let y = 0; y < 4; y++) this.px(g, 0, y, y === 0 ? TRUNK_DARK : TRUNK);
				this.px(g, -1, 3, LEAF);
				this.px(g, 1, 4, LEAF_LIGHT);
				this.px(g, 0, 4, LEAF);
				this.px(g, -1, 5, LEAF_LIGHT);
				this.px(g, 0, 5, LEAF_DARK);
				break;
			}
			case 'young': {
				for (let y = 0; y < 6; y++) this.px(g, 0, y, y < 2 ? TRUNK_DARK : TRUNK);
				this.px(g, -1, 4, TRUNK);
				this.blob(g, 0, 8, 3, LEAF, rng);
				break;
			}
			case 'grown': {
				for (let y = 0; y < 8; y++) {
					this.px(g, 0, y, y < 2 ? TRUNK_DARK : TRUNK);
					if (y < 3) this.px(g, -1, y, TRUNK_DARK);
				}
				this.px(g, -2, 5, TRUNK);
				this.px(g, 2, 6, TRUNK);
				this.blob(g, 0, 11, 4, LEAF, rng);
				this.blob(g, -3, 9, 2, LEAF, rng);
				this.blob(g, 3, 10, 2, LEAF, rng);
				break;
			}
			case 'ancient': {
				for (let y = 0; y < 10; y++) {
					this.px(g, 0, y, TRUNK);
					this.px(g, -1, y, y < 4 ? TRUNK_DARK : TRUNK);
					if (y < 2) this.px(g, 1, y, TRUNK_DARK);
				}
				this.px(g, -3, 7, TRUNK);
				this.px(g, -2, 6, TRUNK);
				this.px(g, 2, 7, TRUNK);
				this.px(g, 3, 8, TRUNK);
				this.blob(g, 0, 14, 6, LEAF, rng);
				this.blob(g, -5, 12, 3, LEAF, rng);
				this.blob(g, 5, 12, 3, LEAF, rng);
				// Two tiny lanterns hanging from the low branches
				for (const lx of [-5, 5]) {
					const topY = 9;
					this.px(g, lx, topY, TRUNK_DARK); // string
					this.px(g, lx, topY - 1, LANTERN_BODY);
					this.px(g, lx, topY - 2, LANTERN_BODY);
					// Remember world-local pixel coords for the glow pass
					this.lanterns.push({ x: lx * PX, y: -(topY - 1) * PX });
				}
				break;
			}
		}
	}
}
