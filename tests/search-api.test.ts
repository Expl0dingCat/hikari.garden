import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const dir = mkdtempSync(join(tmpdir(), 'hikari-search-api-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const { GET } = await import('../src/routes/api/search/+server.js');
const { resetRateLimits } = await import('$lib/server/ratelimit.js');
const { default: db } = await import('$lib/server/db.js');

afterAll(() => {
	db.close();
	rmSync(dir, { recursive: true, force: true });
});

function makeEvent(q: string, ip = '1.2.3.4') {
	return {
		url: new URL(`http://localhost/api/search?q=${encodeURIComponent(q)}`),
		getClientAddress: () => ip
	} as Parameters<typeof GET>[0];
}

describe('GET /api/search', () => {
	it('validates query length, returns results, and rate limits per IP', async () => {
		resetRateLimits();

		const tooShort = await GET(makeEvent('a'));
		expect(tooShort.status).toBe(400);
		expect((await tooShort.json()).error).toBeTypeOf('string');

		const tooLong = await GET(makeEvent('x'.repeat(101)));
		expect(tooLong.status).toBe(400);

		const ok = await GET(makeEvent('  garden  '));
		expect(ok.status).toBe(200);
		expect(Array.isArray((await ok.json()).results)).toBe(true);

		for (let i = 0; i < 30; i++) await GET(makeEvent('garden', '9.9.9.9'));
		const limited = await GET(makeEvent('garden', '9.9.9.9'));
		expect(limited.status).toBe(429);
		expect((await limited.json()).error).toBeTypeOf('string');
	});
});
