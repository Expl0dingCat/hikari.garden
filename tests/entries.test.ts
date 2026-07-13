import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { JournalEntry } from '$lib/types.js';

// Point the db singleton at a temp file BEFORE the module graph loads it
const dir = mkdtempSync(join(tmpdir(), 'hikari-entries-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const entriesModule = await import('$lib/server/entries.js');
const { createEntry, getAllEntries, getEntryById, getEntryByDate, updateEntry, deleteEntry, smellFlower, toggleStar, searchEntries } = entriesModule;
const { default: db } = await import('$lib/server/db.js');

afterAll(() => {
	db.close();
	rmSync(dir, { recursive: true, force: true });
});

function makeEntry(overrides: Partial<JournalEntry> = {}): JournalEntry {
	return {
		id: crypto.randomUUID(),
		date: '2026-07-12',
		createdAt: Date.now(),
		updatedAt: Date.now(),
		title: 'a quiet day',
		text: 'the rain came and went',
		mood: { joy: 0.4, energy: 0.3, tenderness: 0.8, clarity: 0.6, hope: 0.7 },
		moodWords: ['wistful', 'safe'],
		color: '#aabbcc',
		author: 'owner',
		dnaVersion: 1,
		flowerSeed: 999,
		flowerName: 'misty bell',
		tags: ['rain', 'tea'],
		weather: { temp: 18, icon: 'rain', condition: 'Rain' },
		images: ['0'.repeat(8) + '-0000-0000-0000-' + '0'.repeat(12) + '.jpg'],
		song: undefined,
		smells: 0,
		isStarred: false,
		...overrides
	};
}

describe('entries', () => {
	it('round-trips an entry with all optional fields', () => {
		const entry = makeEntry();
		createEntry(entry);
		const loaded = getEntryById(entry.id);
		expect(loaded).toEqual(entry);
		expect(getEntryByDate(entry.date)?.id).toBe(entry.id);
	});

	it('updates fields and preserves the rest', () => {
		const entry = makeEntry({ date: '2026-07-13' });
		createEntry(entry);
		updateEntry({ ...entry, text: 'edited', updatedAt: entry.updatedAt + 1 });
		const loaded = getEntryById(entry.id)!;
		expect(loaded.text).toBe('edited');
		expect(loaded.flowerName).toBe('misty bell');
	});

	it('counts smells and toggles stars', () => {
		const entry = makeEntry({ date: '2026-07-14' });
		createEntry(entry);
		expect(smellFlower(entry.id)).toBe(1);
		expect(smellFlower(entry.id)).toBe(2);
		expect(toggleStar(entry.id)).toBe(true);
		expect(toggleStar(entry.id)).toBe(false);
		expect(smellFlower('nope')).toBeNull();
		expect(toggleStar('nope')).toBeNull();
	});

	it('finds entries by full-text word prefix, and updates the index on edit', () => {
		const entry = makeEntry({ date: '2026-07-16', text: 'lavender fields under thunder' });
		createEntry(entry);
		expect(searchEntries('lavend').some((e) => e.id === entry.id)).toBe(true);
		expect(searchEntries('zzznope')).toEqual([]);
		updateEntry({ ...entry, text: 'quiet snowfall' });
		expect(searchEntries('lavend').some((e) => e.id === entry.id)).toBe(false);
		expect(searchEntries('snowfall').some((e) => e.id === entry.id)).toBe(true);
	});

	it('deletes entries', () => {
		const entry = makeEntry({ date: '2026-07-15' });
		createEntry(entry);
		expect(deleteEntry(entry.id)).toBe(true);
		expect(deleteEntry(entry.id)).toBe(false);
		expect(getEntryById(entry.id)).toBeUndefined();
		expect(getAllEntries().some((e) => e.id === entry.id)).toBe(false);
	});
});
