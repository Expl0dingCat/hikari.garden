import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const dir = mkdtempSync(join(tmpdir(), 'hikari-auth-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const { hashPassword, verifyPassword, createSession, validateSession, destroySession } =
	await import('$lib/server/auth.js');
const { default: db } = await import('$lib/server/db.js');

process.env.HIKARI_ADMIN_PASSWORD_HASH = hashPassword('petal-correct-horse');

afterAll(() => {
	db.close();
	rmSync(dir, { recursive: true, force: true });
});

describe('auth', () => {
	it('verifies the right password and rejects the wrong one', () => {
		expect(verifyPassword('petal-correct-horse')).toBe(true);
		expect(verifyPassword('wrong')).toBe(false);
		expect(verifyPassword('')).toBe(false);
	});

	it('creates and validates sessions', () => {
		const token = createSession();
		expect(validateSession(token)).toBe(true);
		destroySession(token);
		expect(validateSession(token)).toBe(false);
	});

	it('rejects unknown and expired sessions', () => {
		expect(validateSession('not-a-token')).toBe(false);
		const token = createSession();
		db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(Date.now() - 1000, token);
		expect(validateSession(token)).toBe(false);
		// expired session is cleaned up on validation
		expect(db.prepare('SELECT * FROM sessions WHERE token = ?').get(token)).toBeUndefined();
	});
});
