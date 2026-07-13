import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { existsSync, unlinkSync } from 'fs';
import { resolve } from 'path';
import { getAttachment, deleteAttachment } from '$lib/server/attachments.js';
import { isSafeImageFilename, removeImageFiles } from '$lib/server/imagePipeline.js';

const MEDIA_DIR = resolve('data/media');

function safeUnlink(path: string) {
	if (existsSync(path)) {
		unlinkSync(path);
	}
}

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const attachment = getAttachment(params.id);
	if (!attachment) {
		return json({ error: 'Not found' }, { status: 404 });
	}

	if (attachment.filename && isSafeImageFilename(attachment.filename)) {
		// Server-generated names only, but guard against anything odd in the db
		if (attachment.kind === 'voice') {
			safeUnlink(resolve(MEDIA_DIR, attachment.filename));
		} else if (attachment.kind === 'doodle') {
			await removeImageFiles(attachment.filename);
		}
	}

	deleteAttachment(attachment.id);
	return json({ ok: true });
};
