import type { RequestHandler } from './$types.js';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const IMAGE_DIR = resolve('data/images');

const MIME_TYPES: Record<string, string> = {
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	png: 'image/png',
	webp: 'image/webp',
	gif: 'image/gif'
};

/**
 * Serves an uploaded image. `?size=thumb|display` selects a resized webp
 * variant; images uploaded before the pipeline existed (or GIFs, or a bare
 * variant request) fall back to the original file.
 */
export const GET: RequestHandler = async ({ params, url }) => {
	const { filename } = params;

	// Prevent path traversal
	if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
		return new Response('Not found', { status: 404 });
	}

	const size = url.searchParams.get('size');
	const base = filename.replace(/\.\w+$/, '');
	let serve = filename;
	if (size === 'thumb' && existsSync(resolve(IMAGE_DIR, `${base}.thumb.webp`))) {
		serve = `${base}.thumb.webp`;
	} else if (size === 'display' && existsSync(resolve(IMAGE_DIR, `${base}.disp.webp`))) {
		serve = `${base}.disp.webp`;
	}

	const filepath = resolve(IMAGE_DIR, serve);
	if (!existsSync(filepath)) {
		return new Response('Not found', { status: 404 });
	}

	const ext = serve.split('.').pop()?.toLowerCase() || '';
	const contentType = MIME_TYPES[ext] || 'application/octet-stream';
	const buffer = readFileSync(filepath);

	return new Response(buffer, {
		headers: {
			'Content-Type': contentType,
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
};
