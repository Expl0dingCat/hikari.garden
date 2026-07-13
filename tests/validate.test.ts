import { describe, it, expect, beforeEach } from 'vitest';
import { entryCreateSchema, entryUpdateSchema, loginSchema } from '$lib/server/validate.js';
import { rateLimit, resetRateLimits } from '$lib/server/ratelimit.js';

const validEntry = {
	date: '2026-07-12',
	title: 'ok',
	text: 'hello garden',
	mood: { joy: 0.5, energy: 0.5, tenderness: 0.5, clarity: 0.5, hope: 0.5 },
	tags: ['one', 'two'],
	images: ['123e4567-e89b-42d3-a456-426614174000.jpg']
};

describe('entry schemas', () => {
	it('accepts a valid create body', () => {
		expect(entryCreateSchema.safeParse(validEntry).success).toBe(true);
	});

	it('rejects malformed dates, moods out of range, and traversal filenames', () => {
		expect(entryCreateSchema.safeParse({ ...validEntry, date: '12/07/2026' }).success).toBe(false);
		expect(
			entryCreateSchema.safeParse({ ...validEntry, mood: { ...validEntry.mood, joy: 2 } }).success
		).toBe(false);
		expect(
			entryCreateSchema.safeParse({ ...validEntry, images: ['../../etc/passwd'] }).success
		).toBe(false);
		expect(entryCreateSchema.safeParse({ ...validEntry, text: '' }).success).toBe(false);
	});

	it('allows partial updates but rejects junk', () => {
		expect(entryUpdateSchema.safeParse({ text: 'new text' }).success).toBe(true);
		expect(entryUpdateSchema.safeParse({}).success).toBe(true);
		expect(entryUpdateSchema.safeParse({ date: 'tomorrow' }).success).toBe(false);
	});

	it('login schema requires a password', () => {
		expect(loginSchema.safeParse({ password: 'x' }).success).toBe(true);
		expect(loginSchema.safeParse({ password: '' }).success).toBe(false);
		expect(loginSchema.safeParse({}).success).toBe(false);
	});
});

describe('rate limiter', () => {
	beforeEach(() => resetRateLimits());

	it('allows up to the limit then blocks within the window', () => {
		for (let i = 0; i < 5; i++) expect(rateLimit('k', 5, 60_000)).toBe(true);
		expect(rateLimit('k', 5, 60_000)).toBe(false);
	});

	it('tracks keys independently', () => {
		expect(rateLimit('a', 1, 60_000)).toBe(true);
		expect(rateLimit('a', 1, 60_000)).toBe(false);
		expect(rateLimit('b', 1, 60_000)).toBe(true);
	});
});
