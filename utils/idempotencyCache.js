/**
 * Simple in-memory cache for idempotency keys
 * Ensures duplicate requests return cached responses instead of re-processing
 *
 * For production multi-instance deployment, migrate to Redis
 */

const cache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

let cleanupTimer = null;

/**
 * Store a response in the cache with TTL
 * @param {string} key - The idempotency key
 * @param {object} value - The response to cache
 */
function set(key, value) {
    cache.set(key, {
        value,
        expiresAt: Date.now() + CACHE_TTL_MS
    });
    scheduleCleanup();
}

/**
 * Retrieve a cached response if it exists and hasn't expired
 * @param {string} key - The idempotency key
 * @returns {object|null} The cached response or null
 */
function get(key) {
    const entry = cache.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
        cache.delete(key);
        return null;
    }

    return entry.value;
}

/**
 * Check if a key exists in the cache (and isn't expired)
 * @param {string} key - The idempotency key
 * @returns {boolean}
 */
function has(key) {
    const entry = cache.get(key);
    if (!entry) return false;

    if (Date.now() > entry.expiresAt) {
        cache.delete(key);
        return false;
    }

    return true;
}

/**
 * Schedule cleanup of expired entries
 * Runs every 60 seconds if there are entries in the cache
 */
function scheduleCleanup() {
    if (cleanupTimer) return;

    cleanupTimer = setTimeout(() => {
        const now = Date.now();
        let cleaned = 0;

        for (const [key, entry] of cache.entries()) {
            if (now > entry.expiresAt) {
                cache.delete(key);
                cleaned++;
            }
        }

        if (cleaned > 0) {
            console.log(`[IdempotencyCache] Cleaned ${cleaned} expired entries. ${cache.size} remaining.`);
        }

        cleanupTimer = null;

        // Schedule another cleanup if there are still entries
        if (cache.size > 0) {
            scheduleCleanup();
        }
    }, 60000); // Clean every 60 seconds
}

/**
 * Clear all entries (useful for testing)
 */
function clear() {
    cache.clear();
    if (cleanupTimer) {
        clearTimeout(cleanupTimer);
        cleanupTimer = null;
    }
}

/**
 * Get cache statistics (useful for monitoring)
 * @returns {object} Cache stats
 */
function stats() {
    return {
        size: cache.size,
        ttlMs: CACHE_TTL_MS
    };
}

module.exports = { set, get, has, clear, stats };
