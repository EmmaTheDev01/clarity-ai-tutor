/**
 * High-Concurrency Resilience Primitives for PureLearn AI
 *
 * Designed to protect upstream services (Gemini AI, Supabase, Edge Functions)
 * when scaling toward 100,000+ concurrent learners:
 *  - CircuitBreaker: stops cascading retry storms during upstream outages
 *  - TokenBucketRateLimiter: enforces smooth burst limits per client
 *  - RequestDeduplicator: coalesces identical in-flight reads into a single call
 *  - retryWithBackoff: exponential backoff with full jitter to avoid thundering herds
 */

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CircuitBreakerOptions {
  /** Number of consecutive failures before opening the circuit. Default: 5 */
  failureThreshold?: number;
  /** Cooldown window in ms before transitioning from OPEN to HALF_OPEN. Default: 15000 */
  resetTimeoutMs?: number;
  /** Successful probes required in HALF_OPEN to close the circuit. Default: 1 */
  halfOpenSuccessThreshold?: number;
  /** Injectable clock for deterministic unit testing */
  now?: () => number;
}

export class CircuitOpenError extends Error {
  readonly retryAfterMs: number;
  constructor(name: string, retryAfterMs: number) {
    super(`Circuit breaker "${name}" is OPEN. Retry after ${Math.ceil(retryAfterMs / 1000)}s.`);
    this.name = "CircuitOpenError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class CircuitBreaker {
  readonly name: string;
  private state: CircuitState = "CLOSED";
  private failureCount = 0;
  private halfOpenSuccesses = 0;
  private openedAt = 0;

  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly halfOpenSuccessThreshold: number;
  private readonly now: () => number;

  constructor(name: string, options: CircuitBreakerOptions = {}) {
    this.name = name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 15_000;
    this.halfOpenSuccessThreshold = options.halfOpenSuccessThreshold ?? 1;
    this.now = options.now ?? (() => Date.now());
  }

  getState(): CircuitState {
    if (this.state === "OPEN" && this.now() - this.openedAt >= this.resetTimeoutMs) {
      this.state = "HALF_OPEN";
      this.halfOpenSuccesses = 0;
    }
    return this.state;
  }

  getStats() {
    return {
      name: this.name,
      state: this.getState(),
      failureCount: this.failureCount,
    };
  }

  reset(): void {
    this.state = "CLOSED";
    this.failureCount = 0;
    this.halfOpenSuccesses = 0;
    this.openedAt = 0;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const current = this.getState();
    if (current === "OPEN") {
      const remaining = Math.max(0, this.resetTimeoutMs - (this.now() - this.openedAt));
      throw new CircuitOpenError(this.name, remaining);
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    if (this.state === "HALF_OPEN") {
      this.halfOpenSuccesses += 1;
      if (this.halfOpenSuccesses >= this.halfOpenSuccessThreshold) {
        this.reset();
      }
    } else {
      this.failureCount = 0;
    }
  }

  private onFailure(): void {
    if (this.state === "HALF_OPEN") {
      this.state = "OPEN";
      this.openedAt = this.now();
      this.halfOpenSuccesses = 0;
      return;
    }

    this.failureCount += 1;
    if (this.failureCount >= this.failureThreshold) {
      this.state = "OPEN";
      this.openedAt = this.now();
    }
  }
}

export interface RateLimiterOptions {
  /** Maximum burst capacity of tokens */
  capacity: number;
  /** Tokens refilled per second */
  refillPerSecond: number;
  /** Injectable clock for deterministic unit testing */
  now?: () => number;
}

export class TokenBucketRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly capacity: number;
  private readonly refillPerSecond: number;
  private readonly now: () => number;

  constructor(options: RateLimiterOptions) {
    if (options.capacity <= 0) throw new Error("RateLimiter capacity must be > 0");
    if (options.refillPerSecond <= 0) throw new Error("RateLimiter refillPerSecond must be > 0");
    this.capacity = options.capacity;
    this.refillPerSecond = options.refillPerSecond;
    this.now = options.now ?? (() => Date.now());
    this.tokens = options.capacity;
    this.lastRefill = this.now();
  }

  private refill(): void {
    const current = this.now();
    const elapsedSec = Math.max(0, (current - this.lastRefill) / 1000);
    if (elapsedSec > 0) {
      this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSecond);
      this.lastRefill = current;
    }
  }

  tryConsume(cost = 1): boolean {
    this.refill();
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return true;
    }
    return false;
  }

  getAvailableTokens(): number {
    this.refill();
    return Math.floor(this.tokens);
  }
}

/**
 * Coalesces identical concurrent async operations under the same key into a single
 * in-flight promise so 100k clients/components don't stampede identical reads.
 */
export class RequestDeduplicator {
  private readonly inFlight = new Map<string, Promise<unknown>>();

  run<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  size(): number {
    return this.inFlight.size;
  }
}

export interface RetryOptions {
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  shouldRetry?: (err: unknown, attempt: number) => boolean;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

/**
 * Retries an async operation using AWS-style Exponential Backoff with Full Jitter:
 * delay = random(0, min(maxDelayMs, baseDelayMs * 2^attempt))
 */
export async function retryWithBackoff<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const retries = options.retries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 200;
  const maxDelayMs = options.maxDelayMs ?? 5_000;
  const shouldRetry = options.shouldRetry ?? (() => true);
  const sleep = options.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const random = options.random ?? Math.random;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      if (attempt >= retries || !shouldRetry(err, attempt)) {
        throw err;
      }
      const cap = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
      const jitteredDelay = Math.floor(random() * cap);
      await sleep(jitteredDelay);
    }
  }
  throw lastError;
}

/** Shared client-side resilience singletons for PureLearn AI */
export const geminiCircuitBreaker = new CircuitBreaker("gemini-ai", {
  failureThreshold: 5,
  resetTimeoutMs: 15_000,
  halfOpenSuccessThreshold: 1,
});

export const aiRequestLimiter = new TokenBucketRateLimiter({
  capacity: 15,
  refillPerSecond: 1,
});

export const readDeduplicator = new RequestDeduplicator();
