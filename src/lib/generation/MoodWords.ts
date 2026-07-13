import type { MoodVector } from '$lib/types.js';

export interface MoodWord {
	word: string;
	vector: MoodVector;
	hue: number; // 0–360, swatch color for the wheel
}

const w = (
	word: string,
	joy: number,
	energy: number,
	tenderness: number,
	clarity: number,
	hope: number,
	hue: number
): MoodWord => ({ word, vector: { joy, energy, tenderness, clarity, hope }, hue });

/**
 * a curated lexicon of small feelings — spread across the whole
 * emotional sky, from sunlit to submerged. axes: joy, energy,
 * tenderness, clarity, hope (all 0–1).
 */
export const MOOD_WORDS: MoodWord[] = [
	// — joyful, bright
	w('sunlit', 0.95, 0.6, 0.6, 0.8, 0.9, 48),
	w('electric', 0.85, 0.95, 0.3, 0.7, 0.8, 190),
	w('giddy', 0.9, 0.9, 0.5, 0.4, 0.8, 330),
	w('radiant', 0.95, 0.7, 0.7, 0.75, 0.95, 42),
	w('buoyant', 0.85, 0.75, 0.5, 0.7, 0.85, 195),
	w('playful', 0.85, 0.85, 0.55, 0.6, 0.75, 25),
	w('alive', 0.8, 0.9, 0.5, 0.7, 0.85, 140),
	w('effervescent', 0.9, 0.9, 0.4, 0.55, 0.8, 165),
	w('triumphant', 0.9, 0.8, 0.35, 0.85, 0.9, 15),
	w('lucky', 0.85, 0.6, 0.5, 0.6, 0.85, 95),
	// — tender, warm
	w('safe', 0.7, 0.25, 0.9, 0.7, 0.75, 35),
	w('held', 0.65, 0.2, 0.95, 0.6, 0.7, 20),
	w('homesick', 0.35, 0.3, 0.85, 0.55, 0.45, 28),
	w('cherished', 0.75, 0.3, 0.95, 0.65, 0.8, 340),
	w('nostalgic', 0.5, 0.3, 0.85, 0.6, 0.5, 32),
	w('grateful', 0.75, 0.4, 0.85, 0.75, 0.85, 45),
	w('rooted', 0.65, 0.35, 0.8, 0.8, 0.75, 110),
	w('devoted', 0.7, 0.5, 0.95, 0.7, 0.8, 350),
	w('soft-hearted', 0.6, 0.3, 0.95, 0.5, 0.65, 345),
	w('warm', 0.75, 0.4, 0.85, 0.65, 0.75, 30),
	// — calm, still
	w('still', 0.55, 0.1, 0.6, 0.75, 0.6, 210),
	w('serene', 0.7, 0.15, 0.65, 0.85, 0.75, 185),
	w('settled', 0.65, 0.25, 0.6, 0.85, 0.7, 150),
	w('drifting', 0.5, 0.15, 0.55, 0.35, 0.55, 220),
	w('cozy', 0.7, 0.15, 0.85, 0.6, 0.7, 22),
	w('mellow', 0.6, 0.2, 0.6, 0.65, 0.65, 55),
	w('weightless', 0.65, 0.2, 0.45, 0.5, 0.65, 200),
	w('hushed', 0.5, 0.1, 0.65, 0.6, 0.55, 240),
	// — low, heavy
	w('hollow', 0.15, 0.2, 0.3, 0.4, 0.2, 230),
	w('threadbare', 0.2, 0.15, 0.45, 0.35, 0.25, 35),
	w('submerged', 0.15, 0.1, 0.4, 0.2, 0.2, 215),
	w('heavy', 0.2, 0.15, 0.4, 0.45, 0.3, 250),
	w('numb', 0.25, 0.1, 0.1, 0.3, 0.3, 225),
	w('aching', 0.15, 0.3, 0.7, 0.5, 0.3, 355),
	w('bruised', 0.2, 0.25, 0.6, 0.55, 0.35, 280),
	w('weary', 0.3, 0.1, 0.5, 0.5, 0.4, 40),
	w('grieving', 0.1, 0.25, 0.8, 0.6, 0.25, 260),
	w('small', 0.25, 0.2, 0.55, 0.4, 0.35, 205),
	// — restless, frayed
	w('restless', 0.4, 0.85, 0.3, 0.35, 0.5, 10),
	w('jittery', 0.35, 0.9, 0.25, 0.3, 0.45, 50),
	w('frayed', 0.25, 0.7, 0.4, 0.3, 0.35, 5),
	w('wired', 0.45, 0.95, 0.2, 0.45, 0.5, 175),
	w('on edge', 0.3, 0.8, 0.25, 0.4, 0.4, 0),
	w('brittle', 0.25, 0.55, 0.35, 0.45, 0.3, 300),
	w('tangled', 0.35, 0.65, 0.5, 0.2, 0.45, 285),
	w('storm-tossed', 0.3, 0.85, 0.45, 0.25, 0.4, 235),
	// — complex, bittersweet
	w('wistful', 0.4, 0.25, 0.8, 0.5, 0.5, 265),
	w('bittersweet', 0.5, 0.35, 0.8, 0.65, 0.55, 315),
	w('unmoored', 0.35, 0.45, 0.4, 0.2, 0.4, 218),
	w('brave', 0.55, 0.7, 0.6, 0.75, 0.8, 12),
	w('quiet pride', 0.7, 0.35, 0.7, 0.85, 0.8, 43),
	w('longing', 0.35, 0.4, 0.9, 0.55, 0.55, 335),
	w('mending', 0.5, 0.35, 0.75, 0.6, 0.75, 130),
	w('haunted', 0.2, 0.4, 0.6, 0.35, 0.3, 270),
	w('tender-sore', 0.35, 0.3, 0.9, 0.5, 0.45, 348),
	w('hopeful ache', 0.45, 0.4, 0.8, 0.55, 0.75, 320),
	// — foggy, faraway
	w('foggy', 0.4, 0.2, 0.4, 0.1, 0.45, 210),
	w('adrift', 0.35, 0.25, 0.45, 0.15, 0.4, 200),
	w('blurred', 0.4, 0.3, 0.4, 0.1, 0.5, 245),
	w('faraway', 0.4, 0.15, 0.55, 0.25, 0.45, 255),
	w('muffled', 0.3, 0.15, 0.45, 0.2, 0.4, 230),
	w('ghostly', 0.25, 0.2, 0.45, 0.3, 0.3, 275),
	w('in-between', 0.45, 0.35, 0.5, 0.3, 0.55, 160),
	w('half-awake', 0.45, 0.15, 0.55, 0.2, 0.5, 62)
];

const NEUTRAL: MoodVector = { joy: 0.5, energy: 0.5, tenderness: 0.5, clarity: 0.5, hope: 0.5 };

export function findMoodWord(word: string): MoodWord | undefined {
	return MOOD_WORDS.find((m) => m.word === word);
}

/** average the vectors of the given words; unknown words are skipped, empty -> neutral */
export function blendMoodWords(words: string[]): MoodVector {
	const found = words.map(findMoodWord).filter((m): m is MoodWord => m !== undefined);
	if (found.length === 0) return { ...NEUTRAL };
	const sum = { joy: 0, energy: 0, tenderness: 0, clarity: 0, hope: 0 };
	for (const m of found) {
		sum.joy += m.vector.joy;
		sum.energy += m.vector.energy;
		sum.tenderness += m.vector.tenderness;
		sum.clarity += m.vector.clarity;
		sum.hope += m.vector.hope;
	}
	const n = found.length;
	return {
		joy: sum.joy / n,
		energy: sum.energy / n,
		tenderness: sum.tenderness / n,
		clarity: sum.clarity / n,
		hope: sum.hope / n
	};
}
