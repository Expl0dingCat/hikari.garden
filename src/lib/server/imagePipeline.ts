import { mkdirSync } from 'fs';
import { writeFile, unlink } from 'fs/promises';
import { resolve } from 'path';
import sharp from 'sharp';

/**
 * Shared image variant pipeline — photos (/api/images) and doodles
 * (/api/attachments) both store into data/images with the same layout:
 *   <uuid>.<ext>        — full quality original (re-encoded upstream)
 *   <uuid>.disp.webp    — ≤1600px display variant
 *   <uuid>.thumb.webp   — ≤400px thumbnail
 * One source of truth so tuning widths/quality applies to both.
 */

export const IMAGE_DIR = resolve('data/images');
export const THUMB_WIDTH = 400;
export const DISPLAY_WIDTH = 1600;

mkdirSync(IMAGE_DIR, { recursive: true });

/** True when a stored filename is a bare server-generated name (no path tricks). */
export function isSafeImageFilename(filename: string): boolean {
	return !filename.includes('..') && !filename.includes('/') && !filename.includes('\\');
}

/** Write the .thumb/.disp webp variants for an image whose base id is `id`. */
export async function writeWebpVariants(buffer: Buffer, id: string): Promise<void> {
	for (const [suffix, width, quality] of [
		['thumb', THUMB_WIDTH, 80],
		['disp', DISPLAY_WIDTH, 85]
	] as const) {
		const variant = await sharp(buffer)
			.rotate()
			.resize({ width, withoutEnlargement: true })
			.webp({ quality })
			.toBuffer();
		await writeFile(resolve(IMAGE_DIR, `${id}.${suffix}.webp`), variant);
	}
}

/**
 * Best-effort removal of an image and its variants (missing files are fine).
 * Used both for real deletes and to clean up partial writes on upload failure.
 */
export async function removeImageFiles(filename: string): Promise<void> {
	if (!isSafeImageFilename(filename)) return;
	const id = filename.replace(/\.\w+$/, '');
	for (const name of [filename, `${id}.thumb.webp`, `${id}.disp.webp`]) {
		try {
			await unlink(resolve(IMAGE_DIR, name));
		} catch {
			// already gone (or never written) — nothing to do
		}
	}
}
