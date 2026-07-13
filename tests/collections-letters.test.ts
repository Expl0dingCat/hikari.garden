import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { JournalEntry } from '$lib/types.js';

const dir = mkdtempSync(join(tmpdir(), 'hikari-coll-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const { createEntry, deleteEntry } = await import('$lib/server/entries.js');
const {
	createCollection, getCollections, getCollection, updateCollection, deleteCollection,
	addEntryToCollection, removeEntryFromCollection, getCollectionIdsForEntry
} = await import('$lib/server/collections.js');
const { createLetter, getLetters, openLetter, deleteLetter, countReadyLetters } =
	await import('$lib/server/letters.js');
const { default: db } = await import('$lib/server/db.js');

afterAll(() => {
	db.close();
	rmSync(dir, { recursive: true, force: true });
});

function plantEntry(date: string): JournalEntry {
	const entry: JournalEntry = {
		id: crypto.randomUUID(),
		date,
		createdAt: Date.now(),
		updatedAt: Date.now(),
		title: 't',
		text: 'x',
		mood: { joy: 0.5, energy: 0.5, tenderness: 0.5, clarity: 0.5, hope: 0.5 },
		author: 'owner',
		dnaVersion: 1,
		flowerSeed: 1,
		flowerName: 'f',
		smells: 0,
		isStarred: false
	};
	createEntry(entry);
	return entry;
}

describe('collections', () => {
	it('creates, lists, updates, deletes', () => {
		const c = createCollection('summer 2026', 'warm days');
		expect(getCollections().some((x) => x.id === c.id)).toBe(true);
		updateCollection(c.id, { name: 'summer' });
		expect(getCollection(c.id)?.name).toBe('summer');
		expect(deleteCollection(c.id)).toBe(true);
		expect(getCollection(c.id)).toBeUndefined();
	});

	it('tracks entry membership, dedupes, and cascades on delete', () => {
		const c = createCollection('hard days');
		const e = plantEntry('2026-01-05');
		addEntryToCollection(c.id, e.id);
		addEntryToCollection(c.id, e.id); // INSERT OR IGNORE
		expect(getCollection(c.id)?.entryIds).toEqual([e.id]);
		expect(getCollectionIdsForEntry(e.id)).toEqual([c.id]);
		removeEntryFromCollection(c.id, e.id);
		expect(getCollection(c.id)?.entryIds).toEqual([]);
		// entry deletion cascades out of collections
		addEntryToCollection(c.id, e.id);
		deleteEntry(e.id);
		expect(getCollection(c.id)?.entryIds).toEqual([]);
	});
});

describe('letters', () => {
	it('seals bodies until opened', () => {
		const l = createLetter('dear future me', '2026-01-01');
		const listed = getLetters().find((x) => x.id === l.id)!;
		expect(listed.body).toBe(''); // sealed in list
		const opened = openLetter(l.id, '2026-06-01');
		expect(opened).not.toBe('sealed');
		expect((opened as { body: string }).body).toBe('dear future me');
		// after opening, list includes body
		expect(getLetters().find((x) => x.id === l.id)!.body).toBe('dear future me');
		deleteLetter(l.id);
	});

	it('refuses to open before the unlock date', () => {
		const l = createLetter('not yet', '2030-01-01');
		expect(openLetter(l.id, '2026-07-13')).toBe('sealed');
		expect(openLetter('missing', '2026-07-13')).toBeNull();
		deleteLetter(l.id);
	});

	it('counts ready letters for the mailbox badge', () => {
		const a = createLetter('ready', '2026-01-01');
		const b = createLetter('future', '2031-01-01');
		expect(countReadyLetters('2026-07-13')).toBe(1);
		openLetter(a.id, '2026-07-13');
		expect(countReadyLetters('2026-07-13')).toBe(0);
		deleteLetter(a.id);
		deleteLetter(b.id);
	});
});
