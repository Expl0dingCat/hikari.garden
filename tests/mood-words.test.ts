import { describe, it, expect } from 'vitest';
import { MOOD_WORDS, blendMoodWords, findMoodWord } from '$lib/generation/MoodWords.js';

const AXES = ['joy', 'energy', 'tenderness', 'clarity', 'hope'] as const;

describe('MoodWords', () => {
	it('every word has all five axes within [0, 1]', () => {
		for (const m of MOOD_WORDS) {
			for (const axis of AXES) {
				expect(m.vector[axis], `${m.word}.${axis}`).toBeGreaterThanOrEqual(0);
				expect(m.vector[axis], `${m.word}.${axis}`).toBeLessThanOrEqual(1);
			}
			expect(m.hue).toBeGreaterThanOrEqual(0);
			expect(m.hue).toBeLessThanOrEqual(360);
		}
	});

	it('has no duplicate words', () => {
		const words = MOOD_WORDS.map((m) => m.word);
		expect(new Set(words).size).toBe(words.length);
	});

	it('blends a known pair by averaging each axis', () => {
		const a = findMoodWord('sunlit')!;
		const b = findMoodWord('hollow')!;
		const blended = blendMoodWords(['sunlit', 'hollow']);
		for (const axis of AXES) {
			expect(blended[axis]).toBeCloseTo((a.vector[axis] + b.vector[axis]) / 2, 10);
		}
	});

	it('blends an empty list to neutral 0.5s', () => {
		const blended = blendMoodWords([]);
		for (const axis of AXES) {
			expect(blended[axis]).toBe(0.5);
		}
	});

	it('skips unknown words when blending', () => {
		const a = findMoodWord('wistful')!;
		expect(blendMoodWords(['wistful', 'not-a-feeling'])).toEqual(a.vector);
	});

	it('findMoodWord returns the entry or undefined', () => {
		expect(findMoodWord('wistful')?.word).toBe('wistful');
		expect(findMoodWord('nonexistent')).toBeUndefined();
	});
});
