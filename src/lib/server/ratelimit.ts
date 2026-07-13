const buckets = new Map<string, number[]>();
const MAX_KEYS = 5000;

/**
 * Sliding-window in-memory rate limiter. Returns true if the call is allowed.
 * State resets on server restart, which is acceptable for a single-node app.
 */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
	const now = Date.now();

	if (buckets.size > MAX_KEYS) {
		for (const [k, hits] of buckets) {
			if (hits.every((t) => now - t >= windowMs)) buckets.delete(k);
		}
	}

	const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
	if (hits.length >= max) {
		buckets.set(key, hits);
		return false;
	}
	hits.push(now);
	buckets.set(key, hits);
	return true;
}

/** Test hook. */
export function resetRateLimits() {
	buckets.clear();
}
