import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import type { Attachment, JournalEntry } from '$lib/types.js';

// Point the db singleton at a temp file BEFORE the module graph loads it
const dir = mkdtempSync(join(tmpdir(), 'hikari-attachments-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const attachmentsModule = await import('$lib/server/attachments.js');
const {
	addAttachment,
	getAttachment,
	getAttachmentsForEntry,
	getAttachmentsForEntries,
	deleteAttachment
} = attachmentsModule;
const { createEntry, deleteEntry } = await import('$lib/server/entries.js');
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
		author: 'owner',
		dnaVersion: 2,
		flowerSeed: 999,
		flowerName: 'misty bell',
		smells: 0,
		isStarred: false,
		...overrides
	};
}

function makeAttachment(entryId: string, overrides: Partial<Attachment> = {}): Attachment {
	return {
		id: crypto.randomUUID(),
		entryId,
		kind: 'voice',
		filename: `${crypto.randomUUID()}.webm`,
		meta: { duration: 12.5 },
		createdAt: Date.now(),
		...overrides
	};
}

describe('attachments', () => {
	it('adds and fetches attachments per entry', () => {
		const entry = makeEntry();
		createEntry(entry);
		const a = makeAttachment(entry.id);
		addAttachment(a);

		expect(getAttachment(a.id)).toEqual(a);
		expect(getAttachmentsForEntry(entry.id)).toEqual([a]);
		expect(getAttachmentsForEntry('nope')).toEqual([]);
	});

	it('batch-fetches attachments for multiple entries in one map', () => {
		const one = makeEntry({ date: '2026-07-13' });
		const two = makeEntry({ date: '2026-07-14' });
		const bare = makeEntry({ date: '2026-07-15' });
		createEntry(one);
		createEntry(two);
		createEntry(bare);

		const a1 = makeAttachment(one.id, { createdAt: 1000 });
		const a2 = makeAttachment(one.id, { kind: 'gratitude', filename: undefined, meta: { lines: ['tea'] }, createdAt: 2000 });
		const b1 = makeAttachment(two.id, { kind: 'doodle', meta: undefined });
		addAttachment(a1);
		addAttachment(a2);
		addAttachment(b1);

		const map = getAttachmentsForEntries([one.id, two.id, bare.id]);
		expect(map.get(one.id)).toEqual([a1, a2]);
		expect(map.get(two.id)).toEqual([b1]);
		expect(map.has(bare.id)).toBe(false);
		expect(getAttachmentsForEntries([])).toEqual(new Map());
	});

	it('deletes attachments', () => {
		const entry = makeEntry({ date: '2026-07-16' });
		createEntry(entry);
		const a = makeAttachment(entry.id);
		addAttachment(a);

		expect(deleteAttachment(a.id)).toBe(true);
		expect(deleteAttachment(a.id)).toBe(false);
		expect(getAttachment(a.id)).toBeUndefined();
		expect(getAttachmentsForEntry(entry.id)).toEqual([]);
	});

	it('round-trips meta JSON', () => {
		const entry = makeEntry({ date: '2026-07-17' });
		createEntry(entry);
		const meta = { lines: ['warm socks', 'a letter', 'the smell of rain'] };
		const a = makeAttachment(entry.id, { kind: 'gratitude', filename: undefined, meta });
		addAttachment(a);

		const loaded = getAttachment(a.id)!;
		expect(loaded.meta).toEqual(meta);
		expect(loaded.filename).toBeUndefined();
	});

	it('cascades attachment deletion when the entry is deleted', () => {
		const entry = makeEntry({ date: '2026-07-18' });
		createEntry(entry);
		const a = makeAttachment(entry.id);
		const b = makeAttachment(entry.id, { kind: 'doodle' });
		addAttachment(a);
		addAttachment(b);

		expect(getAttachmentsForEntry(entry.id)).toHaveLength(2);
		expect(deleteEntry(entry.id)).toBe(true);
		expect(getAttachmentsForEntry(entry.id)).toEqual([]);
		expect(getAttachment(a.id)).toBeUndefined();
		expect(getAttachment(b.id)).toBeUndefined();
	});
});
