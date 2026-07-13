import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const dir = mkdtempSync(join(tmpdir(), 'hikari-companion-'));
process.env.HIKARI_DB_PATH = join(dir, 'test.db');

const { hashPassword, verifyLogin, createSession, getSessionRole, validateSession } =
	await import('$lib/server/auth.js');
const { default: db } = await import('$lib/server/db.js');

process.env.HIKARI_ADMIN_PASSWORD_HASH = hashPassword('owner-petal-key');
process.env.HIKARI_COMPANION_PASSWORD_HASH = hashPassword('companion-dew-key');

afterAll(() => {
	db.close();
	rmSync(dir, { recursive: true, force: true });
});

describe('companion login', () => {
	it('resolves the owner password to the owner role', () => {
		expect(verifyLogin('owner-petal-key')).toBe('owner');
	});

	it('resolves the companion password to the companion role', () => {
		expect(verifyLogin('companion-dew-key')).toBe('companion');
	});

	it('rejects a wrong password', () => {
		expect(verifyLogin('not-a-key')).toBeNull();
		expect(verifyLogin('')).toBeNull();
	});

	it('ignores the companion password when the companion env is unset', () => {
		const saved = process.env.HIKARI_COMPANION_PASSWORD_HASH;
		delete process.env.HIKARI_COMPANION_PASSWORD_HASH;
		expect(verifyLogin('companion-dew-key')).toBeNull();
		expect(verifyLogin('owner-petal-key')).toBe('owner');

		// empty string counts as unset too
		process.env.HIKARI_COMPANION_PASSWORD_HASH = '';
		expect(verifyLogin('companion-dew-key')).toBeNull();

		process.env.HIKARI_COMPANION_PASSWORD_HASH = saved;
	});
});

describe('session roles', () => {
	it('round-trips the owner role', () => {
		const token = createSession('owner');
		expect(getSessionRole(token)).toBe('owner');
		expect(validateSession(token)).toBe(true);
	});

	it('round-trips the companion role', () => {
		const token = createSession('companion');
		expect(getSessionRole(token)).toBe('companion');
		expect(validateSession(token)).toBe(true);
	});

	it('defaults to owner when no role is given', () => {
		const token = createSession();
		expect(getSessionRole(token)).toBe('owner');
	});

	it('returns null for expired and unknown sessions', () => {
		expect(getSessionRole('not-a-token')).toBeNull();

		const token = createSession('companion');
		db.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(Date.now() - 1000, token);
		expect(getSessionRole(token)).toBeNull();
		expect(validateSession(token)).toBe(false);
		// expired session is cleaned up on lookup
		expect(db.prepare('SELECT * FROM sessions WHERE token = ?').get(token)).toBeUndefined();
	});
});
