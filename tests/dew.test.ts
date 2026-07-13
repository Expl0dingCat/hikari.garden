import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { JournalEntry } from '$lib/types.js';

// Point the db singleton at a temp file BEFORE the module graph loads it
const dir = mkdtempSync(join(tmpdir(), 'hikari-dew-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const { giftDew, getDewCount, getDewCounts } = await import('$lib/server/dew.js');
const { createEntry } = await import('$lib/server/entries.js');
const { default: db } = await import('$lib/server/db.js');

afterAll(() => {
	db.close();
	rmSync(dir, { recursive: true, force: true });
});

let day = 1;
function makeEntry(): JournalEntry {
	const entry: JournalEntry = {
		id: crypto.randomUUID(),
		date: `2026-07-${String(day++).padStart(2, '0')}`,
		createdAt: Date.now(),
		updatedAt: Date.now(),
		title: 'a quiet day',
		text: 'the rain came and went',
		mood: { joy: 0.4, energy: 0.3, tenderness: 0.8, clarity: 0.6, hope: 0.7 },
		author: 'owner',
		dnaVersion: 2,
		flowerSeed: 123,
		flowerName: 'misty bell',
		tags: [],
		smells: 0,
		isStarred: false
	};
	createEntry(entry);
	return entry;
}

describe('dew gifts', () => {
	it('counts the first gift', () => {
		const entry = makeEntry();
		expect(giftDew(entry.id, 'hash-a')).toEqual({ gifted: true, count: 1 });
		expect(getDewCount(entry.id)).toBe(1);
	});

	it('ignores a duplicate gift from the same hash', () => {
		const entry = makeEntry();
		giftDew(entry.id, 'hash-a');
		expect(giftDew(entry.id, 'hash-a')).toEqual({ gifted: false, count: 1 });
	});

	it('accumulates gifts from different hashes', () => {
		const entry = makeEntry();
		giftDew(entry.id, 'hash-a');
		giftDew(entry.id, 'hash-b');
		expect(giftDew(entry.id, 'hash-c')).toEqual({ gifted: true, count: 3 });
	});

	it('returns batch counts as a map', () => {
		const one = makeEntry();
		const two = makeEntry();
		const dry = makeEntry();
		giftDew(one.id, 'hash-a');
		giftDew(two.id, 'hash-a');
		giftDew(two.id, 'hash-b');
		const counts = getDewCounts([one.id, two.id, dry.id]);
		expect(counts.get(one.id)).toBe(1);
		expect(counts.get(two.id)).toBe(2);
		expect(counts.has(dry.id)).toBe(false);
		expect(getDewCounts([])).toEqual(new Map());
	});

	it('reports 0 for an unknown entry', () => {
		expect(getDewCount('does-not-exist')).toBe(0);
	});
});
