import { json } from '@sveltejs/kit';
import { z } from 'zod';

export const moodSchema = z.object({
	joy: z.number().min(0).max(1),
	energy: z.number().min(0).max(1),
	tenderness: z.number().min(0).max(1),
	clarity: z.number().min(0).max(1),
	hope: z.number().min(0).max(1)
});

export const weatherSchema = z.object({
	temp: z.number().min(-90).max(60),
	icon: z.string().max(32),
	condition: z.string().max(64)
});

export const songSchema = z.object({
	trackId: z.string().max(64),
	title: z.string().max(300),
	artist: z.string().max(300),
	albumArt: z.string().url().max(600),
	spotifyUrl: z.string().url().max(600),
	previewUrl: z
		.string()
		.url()
		.max(600)
		.nullish()
		.transform((v) => v ?? undefined)
});

// Filenames are server-generated UUIDs — anything else is rejected
const imageFilename = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/);

const moodWords = z.array(z.string().min(1).max(24)).max(3);
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'expected #rrggbb');

export const entryCreateSchema = z.object({
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD'),
	title: z.string().max(50).optional(),
	text: z.string().min(1).max(100_000),
	mood: moodSchema,
	moodWords: moodWords.optional(),
	color: hexColor.nullish(),
	flowerSeed: z.number().int().optional(),
	tags: z.array(z.string().min(1).max(40)).max(3).optional(),
	weather: weatherSchema.nullish(),
	images: z.array(imageFilename).max(20).optional(),
	song: songSchema.nullish()
});

export const entryUpdateSchema = z.object({
	date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD').optional(),
	text: z.string().min(1).max(100_000).optional(),
	mood: moodSchema.optional(),
	moodWords: moodWords.optional(),
	color: hexColor.nullish(),
	tags: z.array(z.string().min(1).max(40)).max(3).optional()
});

export const entryActionSchema = z.object({
	action: z.enum(['smell', 'star'])
});

export const loginSchema = z.object({
	password: z.string().min(1).max(200)
});

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

export const collectionCreateSchema = z.object({
	name: z.string().min(1).max(60),
	description: z.string().max(300).optional()
});

export const collectionUpdateSchema = z.object({
	name: z.string().min(1).max(60).optional(),
	description: z.string().max(300).nullish(),
	sort: z.number().int().min(0).max(10_000).optional()
});

export const collectionEntryActionSchema = z.object({
	action: z.enum(['add', 'remove']),
	entryId: uuid
});

export const letterCreateSchema = z.object({
	body: z.string().min(1).max(20_000),
	unlockDate: isoDate,
	entryId: uuid.optional()
});

export const letterActionSchema = z.object({
	action: z.literal('open')
});

type ReadResult<T> = { ok: true; data: T } | { ok: false; response: Response };

/** Parse and validate a JSON request body; on failure returns a ready 400 response. */
export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<ReadResult<T>> {
	let raw: unknown;
	try {
		raw = await request.json();
	} catch {
		return { ok: false, response: json({ error: 'Invalid JSON body' }, { status: 400 }) };
	}
	const parsed = schema.safeParse(raw);
	if (!parsed.success) {
		const details = parsed.error.issues
			.slice(0, 5)
			.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`);
		return {
			ok: false,
			response: json({ error: `Invalid request — ${details.join('; ')}` }, { status: 400 })
		};
	}
	return { ok: true, data: parsed.data };
}
