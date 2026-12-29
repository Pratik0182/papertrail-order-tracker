interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();
const CLEANUP_INTERVAL = 200;
let callCount = 0;

/**
 * Lightweight in-memory sliding-window rate limiter.
 * Suitable for single-instance Node deployments and local demos;
 * swap to Upstash Redis / distributed store for multi-instance production.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  callCount += 1;

  if (callCount % CLEANUP_INTERVAL === 0) {
    for (const [bucketKey, bucket] of buckets.entries()) {
      const fresh = bucket.timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) {
        buckets.delete(bucketKey);
      } else {
        bucket.timestamps = fresh;
      }
    }
  }

  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}
