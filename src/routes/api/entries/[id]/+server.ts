import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { existsSync, unlinkSync } from 'fs';
import { resolve } from 'path';
import { getEntryById, updateEntry, deleteEntry, smellFlower, toggleStar } from '$lib/server/entries.js';
import { getAttachmentsForEntry } from '$lib/server/attachments.js';
import { generateFlowerName } from '$lib/generation/NameGenerator.js';
import { hashString } from '$lib/generation/SeededRandom.js';
import { entryActionSchema, entryUpdateSchema, readJson } from '$lib/server/validate.js';
import { rateLimit } from '$lib/server/ratelimit.js';
import { isSafeImageFilename, removeImageFiles } from '$lib/server/imagePipeline.js';

const MEDIA_DIR = resolve('data/media');

export const POST: RequestHandler = async ({ params, request, locals, getClientAddress }) => {
	const result = await readJson(request, entryActionSchema);
	if (!result.ok) return result.response;

	if (result.data.action === 'smell') {
		// Public, but lightly limited per visitor+flower
		if (!rateLimit(`smell:${getClientAddress()}:${params.id}`, 30, 60_000)) {
			return json({ error: 'Too many requests' }, { status: 429 });
		}
		const smells = smellFlower(params.id);
		if (smells === null) {
			return json({ error: 'Not found' }, { status: 404 });
		}
		return json({ smells });
	}
	// action === 'star' — owner only
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	const isStarred = toggleStar(params.id);
	if (isStarred === null) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	return json({ isStarred });
};

export const PUT: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const existing = getEntryById(params.id);
	if (!existing) {
		return json({ error: 'Not found' }, { status: 404 });
	}

	const result = await readJson(request, entryUpdateSchema);
	if (!result.ok) return result.response;
	const body = result.data;
	const updated = {
		...existing,
		date: body.date ?? existing.date,
		updatedAt: Date.now(),
		text: body.text ?? existing.text,
		mood: body.mood ?? existing.mood,
		moodWords: body.moodWords ?? existing.moodWords,
		color: body.color === null ? undefined : (body.color ?? existing.color),
		flowerSeed: body.mood
			? hashString(existing.id + (body.date ?? existing.date))
			: existing.flowerSeed,
		flowerName: body.mood
			? generateFlowerName(
					body.mood,
					hashString(existing.id + (body.date ?? existing.date))
				)
			: existing.flowerName,
		tags: body.tags !== undefined ? body.tags : existing.tags
	};

	updateEntry(updated);
	return json(updated);
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	// Snapshot file references BEFORE deleting — the attachments cascade
	// (ON DELETE CASCADE) erases the only record of these filenames.
	const entry = getEntryById(params.id);
	if (!entry) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	const attachments = getAttachmentsForEntry(params.id);

	const deleted = deleteEntry(params.id);
	if (!deleted) {
		return json({ error: 'Not found' }, { status: 404 });
	}

	// Best-effort disk cleanup — the row is gone, so orphans are unrecoverable
	for (const img of entry.images ?? []) {
		await removeImageFiles(img);
	}
	for (const a of attachments) {
		if (!a.filename || !isSafeImageFilename(a.filename)) continue;
		if (a.kind === 'voice') {
			const path = resolve(MEDIA_DIR, a.filename);
			if (existsSync(path)) unlinkSync(path);
		} else if (a.kind === 'doodle') {
			await removeImageFiles(a.filename);
		}
	}

	return json({ ok: true });
};
