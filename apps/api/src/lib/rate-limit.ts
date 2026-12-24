interface Bucket {
  count: number;
  until: number;
}

export class MemoryRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly maxEntries: number;

  constructor(maxEntries = 10_000) {
    this.maxEntries = maxEntries;
  }

  public consume(key: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    this.prune(now);

    const existing = this.buckets.get(key);
    if (!existing || existing.until <= now) {
      if (this.buckets.size >= this.maxEntries) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) this.buckets.delete(oldestKey);
      }
      this.buckets.set(key, { count: 1, until: now + windowMs });
      return true;
    }

    existing.count += 1;
    return existing.count <= limit;
  }

  public reset(key: string): void {
    this.buckets.delete(key);
  }

  private prune(now: number): void {
    if (this.buckets.size < 64) return;
    for (const [key, value] of this.buckets) {
      if (value.until <= now) this.buckets.delete(key);
    }
  }
}
