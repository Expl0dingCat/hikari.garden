import { describe, it, expect } from 'vitest';
import {
	generateFlowerDNA,
	getGrowthFactor,
	getMutation,
	hybridMixFactor
} from '$lib/generation/FlowerDNA.js';
import type { MoodVector } from '$lib/types.js';

const mood: MoodVector = { joy: 0.7, energy: 0.4, tenderness: 0.9, clarity: 0.2, hope: 0.6 };

// Seeds verified mutation-free (getMutation === null) so hybrid/companion
// assertions are not polluted by a rarity roll.
const CLEAN_A = 100;
const CLEAN_B = 101;
// Seed verified to roll the 'silver-stem' mutation.
const SILVER_SEED = 41;

/**
 * Captured from the tree BEFORE the living-garden work. dnaVersion 1
 * entries must render pixel-identical forever, so this object must never
 * change — if this test fails, the sacred rule has been broken.
 */
const V1_SNAPSHOT = {
	petalCount: 9,
	petalShape: 'round',
	petalSize: 1.104498217254877,
	bloomState: 0.45466212521324906,
	stemHeight: 13,
	stemCurve: 0.7081387904663088,
	leafCount: 2,
	petalColors: ['#ff8514', '#ff7317'],
	centerColor: '#fff6e1',
	stemColor: '#578a2e',
	symmetry: 'bilateral',
	rotation: 0.0732343114214018,
	petalVariation: [
		1.2318389767222107, 1.2031239814218133, 1.2440587164834143, 1.0663834745902567,
		0.8693893508147448, 0.9861382763646543, 0.8986234770249575, 1.14165789806284,
		1.1898909359145908
	],
	sparkle: false,
	petalLayers: 1,
	innerPetalShape: 'bell',
	innerPetalColor: '#ff7317',
	droopAngle: 0.33591235883068293,
	centerSize: 1.310055046970956,
	accentColor: '#ff9d14'
};

describe('sacred rule — v1 output is frozen', () => {
	it('generateFlowerDNA(mood, 12345) matches the pre-living-garden snapshot exactly', () => {
		expect(generateFlowerDNA(mood, 12345)).toEqual(V1_SNAPSHOT);
	});

	it('accent override still replaces ONLY accentColor', () => {
		const dna = generateFlowerDNA(mood, 12345, '#123456');
		expect(dna).toEqual({ ...V1_SNAPSHOT, accentColor: '#123456' });
	});
});

describe('growth', () => {
	it('plants as a ~bud and reaches full genetic bloom over ~3 days', () => {
		expect(getGrowthFactor(0)).toBeCloseTo(0.3, 12);
		expect(getGrowthFactor(1.5)).toBeCloseTo(0.65, 12);
		expect(getGrowthFactor(3)).toBe(1);
		expect(getGrowthFactor(10)).toBe(1);
	});
});

describe('hybrids', () => {
	it('same pair always grows the same hybrid', () => {
		const a = generateFlowerDNA(mood, CLEAN_A, undefined, {
			hybrid: { partnerSeed: CLEAN_B }
		});
		const b = generateFlowerDNA(mood, CLEAN_A, undefined, {
			hybrid: { partnerSeed: CLEAN_B }
		});
		expect(a).toEqual(b);
	});

	it('mix factor is order-independent (sorted seed pair)', () => {
		expect(hybridMixFactor(CLEAN_A, CLEAN_B)).toBe(hybridMixFactor(CLEAN_B, CLEAN_A));
		expect(hybridMixFactor(987654, 3)).toBe(hybridMixFactor(3, 987654));
	});

	it('cross-pollination changes only petalColors[1] and innerPetalColor', () => {
		const plain = generateFlowerDNA(mood, CLEAN_A);
		const hybrid = generateFlowerDNA(mood, CLEAN_A, undefined, {
			hybrid: { partnerSeed: CLEAN_B }
		});
		expect(hybrid.petalColors[0]).toBe(plain.petalColors[0]);
		expect(hybrid.petalColors[1]).not.toBe(plain.petalColors[1]);
		expect(hybrid.innerPetalColor).not.toBe(plain.innerPetalColor);
		// every other gene is untouched
		const strip = (d: typeof plain) => ({ ...d, petalColors: null, innerPetalColor: null });
		expect(strip(hybrid)).toEqual(strip(plain));
	});
});

describe('rarity — mutations', () => {
	it('roughly 1 in 24 flowers mutate over 5000 seeds (±40%)', () => {
		let count = 0;
		for (let seed = 0; seed < 5000; seed++) {
			if (getMutation({ flowerSeed: seed, dnaVersion: 2 })) count++;
		}
		const expected = 5000 / 24;
		expect(count).toBeGreaterThanOrEqual(Math.floor(expected * 0.6));
		expect(count).toBeLessThanOrEqual(Math.ceil(expected * 1.4));
	});

	it('is stable for fixed seeds', () => {
		expect(getMutation({ flowerSeed: SILVER_SEED, dnaVersion: 2 })).toEqual({
			id: 'silver-stem',
			name: 'a silver stem'
		});
		expect(getMutation({ flowerSeed: SILVER_SEED, dnaVersion: 2 })).toEqual(
			getMutation({ flowerSeed: SILVER_SEED, dnaVersion: 2 })
		);
		expect(getMutation({ flowerSeed: CLEAN_A, dnaVersion: 2 })).toBeNull();
	});

	it('only ever rolls one of the three named mutations', () => {
		const ids = new Set<string>();
		for (let seed = 0; seed < 5000; seed++) {
			const m = getMutation({ flowerSeed: seed, dnaVersion: 2 });
			if (m) ids.add(`${m.id}:${m.name}`);
		}
		expect([...ids].sort()).toEqual([
			'double-crown:a double crown',
			'moonlit-glow:moonlit glow',
			'silver-stem:a silver stem'
		]);
	});

	it('v1 entries never mutate', () => {
		expect(getMutation({ flowerSeed: SILVER_SEED, dnaVersion: 1 })).toBeNull();
	});

	it('mutations express in v2 DNA but never in v1 DNA', () => {
		const v1 = generateFlowerDNA(mood, SILVER_SEED);
		const v2 = generateFlowerDNA(mood, SILVER_SEED, undefined, {});
		expect(v2.stemColor).toBe('#a8b2c0'); // moonlit silver-grey
		expect(v1.stemColor).not.toBe('#a8b2c0');
	});

	it('double crown forces two layers and keeps petalVariation in step', () => {
		let found = false;
		for (let seed = 0; seed < 5000 && !found; seed++) {
			if (getMutation({ flowerSeed: seed, dnaVersion: 2 })?.id !== 'double-crown') continue;
			found = true;
			const v1 = generateFlowerDNA(mood, seed);
			const v2 = generateFlowerDNA(mood, seed, undefined, {});
			expect(v2.petalLayers).toBe(2);
			expect(v2.petalCount).toBe(Math.min(14, v1.petalCount + 2));
			expect(v2.petalVariation.length).toBeGreaterThanOrEqual(v2.petalCount);
		}
		expect(found).toBe(true);
	});
});

describe('companion tint', () => {
	it('shifts stemColor for v2 companion flowers, touching nothing else', () => {
		const owner = generateFlowerDNA(mood, CLEAN_A, undefined, { author: 'owner' });
		const companion = generateFlowerDNA(mood, CLEAN_A, undefined, { author: 'companion' });
		expect(companion.stemColor).not.toBe(owner.stemColor);
		expect({ ...companion, stemColor: null }).toEqual({ ...owner, stemColor: null });
	});

	it('never changes v1 flowers — the legacy call has no author channel', () => {
		// A v1 entry is generated without the v2 options bag at all; its stem
		// must equal the frozen snapshot no matter who wrote the entry.
		expect(generateFlowerDNA(mood, 12345).stemColor).toBe(V1_SNAPSHOT.stemColor);
	});
});
