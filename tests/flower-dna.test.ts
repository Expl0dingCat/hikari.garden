import { describe, it, expect } from 'vitest';
import { generateFlowerDNA } from '$lib/generation/FlowerDNA.js';
import type { MoodVector } from '$lib/types.js';

const mood: MoodVector = { joy: 0.7, energy: 0.4, tenderness: 0.9, clarity: 0.2, hope: 0.6 };

describe('FlowerDNA', () => {
	it('is deterministic — same mood + seed always grows the same flower', () => {
		const a = generateFlowerDNA(mood, 12345);
		const b = generateFlowerDNA(mood, 12345);
		expect(a).toEqual(b);
	});

	it('different seeds grow different flowers', () => {
		const a = generateFlowerDNA(mood, 1);
		const b = generateFlowerDNA(mood, 2);
		expect(a).not.toEqual(b);
	});

	it('stays within documented gene ranges across many seeds', () => {
		for (let seed = 0; seed < 500; seed++) {
			const dna = generateFlowerDNA(mood, seed);
			expect(dna.petalCount).toBeGreaterThanOrEqual(3);
			expect(dna.petalCount).toBeLessThanOrEqual(14);
			expect(dna.bloomState).toBeGreaterThanOrEqual(0);
			expect(dna.bloomState).toBeLessThanOrEqual(1);
			expect(dna.petalLayers).toBeGreaterThanOrEqual(1);
			expect(dna.petalLayers).toBeLessThanOrEqual(2);
			expect(dna.leafCount).toBeGreaterThanOrEqual(0);
			expect(dna.leafCount).toBeLessThanOrEqual(4);
		}
	});
});
