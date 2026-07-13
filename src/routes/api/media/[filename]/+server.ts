import type { RequestHandler } from './$types.js';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const MEDIA_DIR = resolve('data/media');

const MIME_TYPES: Record<string, string> = {
	webm: 'audio/webm',
	ogg: 'audio/ogg',
	m4a: 'audio/mp4',
	mp4: 'audio/mp4',
	mp3: 'audio/mpeg'
};

/** Serves an uploaded voice note. Filenames are server-generated UUIDs. */
export const GET: RequestHandler = async ({ params }) => {
	const { filename } = params;

	// Prevent path traversal
	if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
		return new Response('Not found', { status: 404 });
	}

	const ext = filename.split('.').pop()?.toLowerCase() || '';
	const contentType = MIME_TYPES[ext];
	if (!contentType) {
		return new Response('Not found', { status: 404 });
	}

	const filepath = resolve(MEDIA_DIR, filename);
	if (!existsSync(filepath)) {
		return new Response('Not found', { status: 404 });
	}

	const buffer = readFileSync(filepath);

	return new Response(buffer, {
		headers: {
			'Content-Type': contentType,
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
};
