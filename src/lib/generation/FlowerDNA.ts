import type { MoodVector, FlowerDNA, PetalShapeId, EntryAuthor } from '$lib/types.js';
import { mulberry32, hashString, pick, range, rangeInt } from './SeededRandom.js';
import { getPalette, lerpColor, rotateHue } from './ColorPalettes.js';
import { getAllShapeIds } from './PetalShapes.js';

/**
 * Optional v2 gene expression. Callers must pass this ONLY for entries with
 * dnaVersion >= 2 — when omitted, generateFlowerDNA is byte-for-byte the
 * v1 function and legacy flowers stay pixel-identical forever.
 */
export interface V2Genes {
	/** Cross-pollination: seed of another entry planted within 48h */
	hybrid?: { partnerSeed: number };
	/** 'companion' shifts the stem hue ~40° toward teal */
	author?: EntryAuthor;
}

/**
 * Growth curve for dnaVersion >= 2 flowers: new flowers plant as ~buds
 * (30% of their genetic bloom) and reach full bloom over ~3 real days.
 */
export function getGrowthFactor(ageDays: number): number {
	return Math.min(1, 0.3 + 0.7 * (ageDays / 3));
}

/**
 * Neutral mood used to derive a hybrid partner's palette from its seed
 * alone. Using a fixed mood (not the partner entry's actual mood) keeps
 * hybrids deterministic from the two seeds and stable even if the partner
 * entry is later edited.
 */
const NEUTRAL_MOOD: MoodVector = { joy: 0.5, energy: 0.5, tenderness: 0.5, clarity: 0.5, hope: 0.5 };

/**
 * Shared blend strength for a hybrid pair. Seeds are sorted before hashing
 * so the pair (a, b) and (b, a) always mix with the same factor —
 * order-independent cross-pollination.
 */
export function hybridMixFactor(seedA: number, seedB: number): number {
	const lo = Math.min(seedA, seedB);
	const hi = Math.max(seedA, seedB);
	const rng = mulberry32(hashString(`hybrid:${lo}:${hi}`));
	return 0.4 + rng() * 0.25;
}

const MUTATION_RATE = 1 / 24;
const MUTATIONS = [
	{ id: 'silver-stem', name: 'a silver stem' },
	{ id: 'double-crown', name: 'a double crown' },
	{ id: 'moonlit-glow', name: 'moonlit glow' }
] as const;

/** Moonlit silver-grey used for the silver-stem mutation (stem + leaves) */
const SILVER_STEM = '#a8b2c0';

/**
 * Rarity roll — ~1 in 24 dnaVersion >= 2 flowers carries exactly one
 * mutation, decided purely by the flower's seed. Returns null for v1
 * entries (they never mutate) and for unmutated seeds.
 */
export function getMutation(entry: { flowerSeed: number; dnaVersion: number }): { id: string; name: string } | null {
	if ((entry.dnaVersion ?? 1) < 2) return null;
	const rng = mulberry32(hashString(`mutation:${entry.flowerSeed}`));
	if (rng() >= MUTATION_RATE) return null;
	const idx = Math.min(MUTATIONS.length - 1, Math.floor(rng() * MUTATIONS.length));
	return MUTATIONS[idx];
}

const SHAPE_MOOD_MAP: Record<string, PetalShapeId[]> = {
	tender: ['round', 'heart', 'bell', 'lotus'],
	sharp: ['pointed', 'star', 'jagged', 'flame', 'spade'],
	ethereal: ['wispy', 'teardrop', 'crescent', 'needle'],
	wide: ['fan', 'round', 'bell', 'lotus']
};

function selectPetalShape(mood: MoodVector, rng: () => number): PetalShapeId {
	const roll = rng();

	// 30% chance of any shape regardless of mood (wild variety)
	if (roll < 0.3) return pick(rng, getAllShapeIds());

	// Mood-influenced selection
	if (mood.tenderness > 0.65) return pick(rng, SHAPE_MOOD_MAP.tender);
	if (mood.energy > 0.7 && mood.joy < 0.4) return pick(rng, SHAPE_MOOD_MAP.sharp);
	if (mood.clarity < 0.3 || mood.energy < 0.3) return pick(rng, SHAPE_MOOD_MAP.ethereal);
	if (mood.energy < 0.4 && mood.tenderness > 0.4) return pick(rng, SHAPE_MOOD_MAP.wide);

	return pick(rng, getAllShapeIds());
}

/**
 * Deterministic DNA from (mood, seed). `accentOverride` (the entry's
 * "color of the day") replaces ONLY dna.accentColor — every other gene and
 * every rng draw is untouched, so v1 flowers stay pixel-identical.
 *
 * `v2` gates ALL living-garden behavior (hybrids, companion tint,
 * mutations) — pass it only for entries with dnaVersion >= 2. Every v2
 * change is post-processing on the finished gene object using separate
 * seeded rng streams, so the base draws (and therefore v1 output) are
 * untouched.
 */
export function generateFlowerDNA(
	mood: MoodVector,
	seed: number,
	accentOverride?: string,
	v2?: V2Genes
): FlowerDNA {
	const rng = mulberry32(seed);

	// Palette selection now uses weighted random instead of blending
	const palette = getPalette(mood, rng);

	// --- Petal count: wider range, more seed influence ---
	const moodInfluence = mood.joy * 0.4 + mood.energy * 0.3 + mood.hope * 0.3;
	const basePetals = 3 + Math.round(moodInfluence * 11 + range(rng, -2, 2));
	const petalCount = Math.max(3, Math.min(14, basePetals));

	// --- Bloom state: nonlinear curve ---
	const rawBloom = mood.hope * 0.5 + mood.joy * 0.3 + rng() * 0.2;
	const bloomState = Math.min(1, Math.max(0, rawBloom * rawBloom + range(rng, -0.05, 0.05)));

	// --- Stem: wider range ---
	const stemHeight = Math.round(6 + mood.energy * 20 + range(rng, -3, 3));
	const stemCurve = Math.pow(mood.tenderness, 0.7) * 0.9 + range(rng, -0.15, 0.15);
	const leafCount = rangeInt(rng, 0, Math.round(mood.energy * 2.5 + mood.hope * 1.5));

	// --- Symmetry ---
	const symmetry: 'radial' | 'bilateral' =
		mood.clarity > 0.5 + range(rng, -0.25, 0.25) ? 'radial' : 'bilateral';

	// --- Petal size: wider range, more seed variation ---
	const petalSize = 0.5 + mood.energy * 0.5 + rng() * 0.5 + range(rng, -0.1, 0.1);

	// --- Per-petal variation: wider for low clarity (more organic) ---
	const petalVariation: number[] = [];
	const variationAmount = 0.1 + (1 - mood.clarity) * 0.2;
	for (let i = 0; i < petalCount; i++) {
		petalVariation.push(range(rng, 1 - variationAmount, 1 + variationAmount));
	}

	// --- Sparkle: more conditions ---
	const sparkle = (mood.clarity > 0.7 && rng() > 0.4) || (mood.joy > 0.8 && rng() > 0.6);

	// --- Rotation: slightly wider ---
	const rotation = range(rng, -0.25, 0.25);

	// --- Petal layers: more likely with higher petal counts ---
	const layerRoll = rng();
	const petalLayers = petalCount >= 5 && layerRoll < 0.35 + mood.tenderness * 0.15 ? 2 : 1;

	// --- Inner petal shape (for layered flowers) ---
	const innerPetalShape = selectPetalShape(mood, rng);

	// --- Inner petal color: blend toward center ---
	const innerPetalColor =
		petalLayers >= 2
			? lerpColor(palette.petals[1], palette.center, 0.3 + rng() * 0.4)
			: palette.petals[1];

	// --- Droop angle: sad/low-energy flowers droop ---
	const droopBase = (1 - mood.joy) * 0.3 + (1 - mood.energy) * 0.3 + (1 - mood.hope) * 0.2;
	const droopAngle = Math.max(0, Math.min(1, droopBase + range(rng, -0.15, 0.15)));

	// --- Center size: varies per flower ---
	const centerSize = 1 + rng() * 1.5 + mood.energy * 0.5;

	const dna: FlowerDNA = {
		petalCount,
		petalShape: selectPetalShape(mood, rng),
		petalSize: Math.max(0.4, Math.min(1.8, petalSize)),
		bloomState,
		stemHeight: Math.max(6, Math.min(28, stemHeight)),
		stemCurve: Math.max(0, Math.min(1, stemCurve)),
		leafCount: Math.max(0, Math.min(4, leafCount)),
		petalColors: palette.petals,
		centerColor: palette.center,
		stemColor: palette.stem,
		symmetry,
		rotation,
		petalVariation,
		sparkle,
		petalLayers,
		innerPetalShape,
		innerPetalColor,
		droopAngle,
		centerSize: Math.max(0.5, Math.min(3, centerSize)),
		accentColor: accentOverride ?? palette.accent
	};

	// v1 entries stop here — nothing below may run for them (sacred rule)
	if (!v2) return dna;

	// --- Hybrid: cross-pollination with a neighbor planted within 48h ---
	// The partner's colors come from its seed + NEUTRAL_MOOD only, and the
	// blend strength hashes the SORTED seed pair — same pair, same hybrid.
	if (v2.hybrid) {
		const partner = getPalette(NEUTRAL_MOOD, mulberry32(v2.hybrid.partnerSeed));
		const t = hybridMixFactor(seed, v2.hybrid.partnerSeed);
		dna.petalColors = [dna.petalColors[0], lerpColor(dna.petalColors[1], partner.petals[1], t)];
		dna.innerPetalColor = lerpColor(partner.petals[1], dna.centerColor, 0.35);
	}

	// --- Companion tint: stem leans ~40° toward teal ---
	if (v2.author === 'companion') {
		dna.stemColor = rotateHue(dna.stemColor, 40);
	}

	// --- Rarity: at most one mutation, rolled purely from the seed ---
	const mutation = getMutation({ flowerSeed: seed, dnaVersion: 2 });
	if (mutation) {
		if (mutation.id === 'silver-stem') {
			// Stem AND leaves render from stemColor in PixelArtRenderer
			dna.stemColor = SILVER_STEM;
		} else if (mutation.id === 'double-crown') {
			const wasSingleLayer = dna.petalLayers < 2;
			dna.petalLayers = 2;
			// Inner ring draws the full petalCount, so +2 adds crown petals
			dna.petalCount = Math.min(14, dna.petalCount + 2);
			const mrng = mulberry32(hashString(`mutation-genes:${seed}`));
			while (dna.petalVariation.length < dna.petalCount) {
				dna.petalVariation.push(range(mrng, 0.92, 1.08));
			}
			// Flowers that were single-layer never got a blended inner color;
			// hybrids already derived theirs from the partner — keep that.
			if (wasSingleLayer && !v2.hybrid) {
				dna.innerPetalColor = lerpColor(dna.petalColors[1], dna.centerColor, 0.35);
			}
		} else if (mutation.id === 'moonlit-glow') {
			// DNA half: baked sparkle pixels. FlowerSprite adds the glow pulse.
			dna.sparkle = true;
		}
	}

	return dna;
}
