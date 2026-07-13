import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { mkdirSync } from 'fs';
import { writeFile } from 'fs/promises';
import { resolve } from 'path';
import sharp from 'sharp';
import { z } from 'zod';
import { getEntryById } from '$lib/server/entries.js';
import { addAttachment, getAttachmentsForEntry } from '$lib/server/attachments.js';
import { IMAGE_DIR, writeWebpVariants, removeImageFiles } from '$lib/server/imagePipeline.js';
import type { Attachment, AttachmentKind } from '$lib/types.js';

const MEDIA_DIR = resolve('data/media');

const VOICE_TYPES: Record<string, string> = {
	'audio/webm': 'webm',
	'audio/ogg': 'ogg',
	'audio/mp4': 'm4a',
	'audio/mpeg': 'mp3'
};
const VOICE_MAX_SIZE = 15 * 1024 * 1024; // 15MB
const DOODLE_MAX_SIZE = 5 * 1024 * 1024; // 5MB

mkdirSync(MEDIA_DIR, { recursive: true });

const voiceMetaSchema = z.object({
	duration: z.number().min(0).optional()
});

const gratitudeMetaSchema = z.object({
	lines: z.array(z.string().min(1).max(140)).min(1).max(3)
});

function badRequest(message: string): Response {
	return json({ error: message }, { status: 400 });
}

function parseMeta<T>(raw: string | null, schema: z.ZodType<T>): { ok: true; data: T } | { ok: false; response: Response } {
	let parsed: unknown = {};
	if (raw) {
		try {
			parsed = JSON.parse(raw);
		} catch {
			return { ok: false, response: badRequest('Invalid meta JSON') };
		}
	}
	const result = schema.safeParse(parsed);
	if (!result.success) {
		const details = result.error.issues
			.slice(0, 5)
			.map((i) => `${i.path.join('.') || 'meta'}: ${i.message}`);
		return { ok: false, response: badRequest(`Invalid meta — ${details.join('; ')}`) };
	}
	return { ok: true, data: result.data };
}

/**
 * Stores a doodle PNG exactly like the image upload pipeline (via the shared
 * variant helper in $lib/server/imagePipeline):
 *   <uuid>.png          — re-encoded (metadata stripped, orientation baked in)
 *   <uuid>.disp.webp    — ≤1600px display variant
 *   <uuid>.thumb.webp   — ≤400px thumbnail
 */
async function processDoodle(file: File): Promise<string> {
	const buffer: Buffer = Buffer.from(await file.arrayBuffer());
	const id = crypto.randomUUID();
	const filename = `${id}.png`;

	try {
		const encoded = await sharp(buffer).rotate().png().toBuffer();
		await writeFile(resolve(IMAGE_DIR, filename), encoded);
		await writeWebpVariants(buffer, id);
	} catch (err) {
		// A variant failed mid-set — never leave partial files behind
		await removeImageFiles(filename);
		throw err;
	}

	return filename;
}

export const GET: RequestHandler = async ({ url }) => {
	const entryId = url.searchParams.get('entryId');
	if (!entryId) {
		return badRequest('entryId is required');
	}
	return json({ attachments: getAttachmentsForEntry(entryId) });
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch {
		return badRequest('Expected multipart form data');
	}

	const entryId = formData.get('entryId');
	if (typeof entryId !== 'string' || !entryId) {
		return badRequest('entryId is required');
	}
	if (!getEntryById(entryId)) {
		return json({ error: 'Entry not found' }, { status: 404 });
	}

	const kind = formData.get('kind');
	if (kind !== 'voice' && kind !== 'doodle' && kind !== 'gratitude') {
		return badRequest("kind must be 'voice', 'doodle', or 'gratitude'");
	}

	const fileField = formData.get('file');
	const file = fileField instanceof File && fileField.size > 0 ? fileField : null;
	const rawMeta = formData.get('meta');
	const metaString = typeof rawMeta === 'string' ? rawMeta : null;

	let filename: string | undefined;
	let meta: Record<string, unknown> | undefined;

	if (kind === 'voice') {
		if (!file) {
			return badRequest('voice notes need an audio file');
		}
		const ext = VOICE_TYPES[file.type];
		if (!ext) {
			return badRequest(`Unsupported audio type: ${file.type || 'unknown'}`);
		}
		if (file.size > VOICE_MAX_SIZE) {
			return badRequest('audio is too large (max 15MB)');
		}
		const parsed = parseMeta(metaString, voiceMetaSchema);
		if (!parsed.ok) return parsed.response;
		meta = parsed.data;

		filename = `${crypto.randomUUID()}.${ext}`;
		await writeFile(resolve(MEDIA_DIR, filename), Buffer.from(await file.arrayBuffer()));
	} else if (kind === 'doodle') {
		if (!file) {
			return badRequest('doodles need a PNG file');
		}
		if (file.type !== 'image/png') {
			return badRequest(`doodles must be PNG, got: ${file.type || 'unknown'}`);
		}
		if (file.size > DOODLE_MAX_SIZE) {
			return badRequest('doodle is too large (max 5MB)');
		}
		try {
			filename = await processDoodle(file);
		} catch {
			return badRequest("couldn't process the doodle — is it a valid PNG?");
		}
	} else {
		if (file) {
			return badRequest('gratitude lists carry no file');
		}
		const parsed = parseMeta(metaString, gratitudeMetaSchema);
		if (!parsed.ok) return parsed.response;
		meta = parsed.data;
	}

	const attachment: Attachment = {
		id: crypto.randomUUID(),
		entryId,
		kind: kind as AttachmentKind,
		filename,
		meta,
		createdAt: Date.now()
	};
	addAttachment(attachment);

	return json(attachment, { status: 201 });
};
