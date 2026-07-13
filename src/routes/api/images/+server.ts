import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { writeFile } from 'fs/promises';
import { resolve } from 'path';
import sharp from 'sharp';
import { IMAGE_DIR, writeWebpVariants, removeImageFiles } from '$lib/server/imagePipeline.js';

const INPUT_TYPES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/gif',
	'image/heic',
	'image/heif'
];
const MAX_SIZE = 50 * 1024 * 1024; // 50MB

async function heicToJpeg(buffer: Buffer): Promise<Buffer> {
	const { default: convert } = await import('heic-convert');
	const out = await convert({ buffer, format: 'JPEG', quality: 0.9 });
	return Buffer.from(out);
}

/**
 * Stores three files per upload:
 *   <uuid>.<ext>        — full quality, re-encoded (EXIF/GPS stripped, orientation baked in)
 *   <uuid>.disp.webp    — ≤1600px display variant
 *   <uuid>.thumb.webp   — ≤400px thumbnail
 * HEIC/HEIF inputs are transcoded to JPEG first.
 */
async function processUpload(file: File): Promise<string> {
	let buffer: Buffer = Buffer.from(await file.arrayBuffer());
	let type = file.type;

	if (type === 'image/heic' || type === 'image/heif') {
		buffer = await heicToJpeg(buffer);
		type = 'image/jpeg';
	}

	const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1];
	const id = crypto.randomUUID();
	const filename = `${id}.${ext}`;

	try {
		if (type === 'image/gif') {
			// Animated GIFs pass through untouched (no EXIF concerns in GIF)
			await writeFile(resolve(IMAGE_DIR, filename), buffer);
		} else {
			// Re-encoding drops all metadata; rotate() bakes EXIF orientation first
			const img = sharp(buffer, { animated: type === 'image/webp' }).rotate();
			const encoded =
				type === 'image/jpeg'
					? img.jpeg({ quality: 92, mozjpeg: true })
					: type === 'image/png'
						? img.png()
						: img.webp({ quality: 92 });
			await writeFile(resolve(IMAGE_DIR, filename), await encoded.toBuffer());
		}

		await writeWebpVariants(buffer, id);
	} catch (err) {
		// A variant failed mid-set — never leave partial files behind
		await removeImageFiles(filename);
		throw err;
	}

	return filename;
}

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!(locals.isAdmin || locals.role === 'companion')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const formData = await request.formData();
	const files = formData.getAll('images') as File[];

	if (files.length === 0) {
		return json({ error: 'No files provided' }, { status: 400 });
	}

	const filenames: string[] = [];

	// On any failure, clean up the files already written for this batch —
	// the client discards the whole response, so they would be orphaned.
	const failBatch = async (message: string) => {
		await Promise.all(filenames.map((f) => removeImageFiles(f)));
		return json({ error: message }, { status: 400 });
	};

	for (const file of files) {
		if (!INPUT_TYPES.includes(file.type)) {
			return failBatch(`Unsupported image type: ${file.type || 'unknown'}`);
		}
		if (file.size > MAX_SIZE) {
			return failBatch(`${file.name} is too large (max 50MB)`);
		}
		try {
			filenames.push(await processUpload(file));
		} catch {
			return failBatch(`Couldn't process ${file.name} — is it a valid image?`);
		}
	}

	return json({ filenames }, { status: 201 });
};
