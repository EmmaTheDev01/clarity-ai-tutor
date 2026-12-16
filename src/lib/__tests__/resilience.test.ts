import { describe, it, expect, vi } from "vitest";
import {
  CircuitBreaker,
  CircuitOpenError,
  TokenBucketRateLimiter,
  RequestDeduplicator,
  retryWithBackoff,
} from "@/lib/resilience";

describe("CircuitBreaker", () => {
  it("starts CLOSED and opens after reaching failureThreshold", async () => {
    let clock = 1000;
    const cb = new CircuitBreaker("test-api", {
      failureThreshold: 3,
      resetTimeoutMs: 10_000,
      now: () => clock,
    });

    expect(cb.getState()).toBe("CLOSED");

    for (let i = 0; i < 3; i++) {
      await expect(cb.execute(() => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    }

    expect(cb.getState()).toBe("OPEN");
    await expect(cb.execute(() => Promise.resolve("ok"))).rejects.toBeInstanceOf(CircuitOpenError);
  });

  it("transitions OPEN -> HALF_OPEN -> CLOSED after resetTimeoutMs and successful probe", async () => {
    let clock = 1000;
    const cb = new CircuitBreaker("test-api", {
      failureThreshold: 2,
      resetTimeoutMs: 5_000,
      halfOpenSuccessThreshold: 1,
      now: () => clock,
    });

    await expect(cb.execute(() => Promise.reject(new Error("fail 1")))).rejects.toThrow();
    await expect(cb.execute(() => Promise.reject(new Error("fail 2")))).rejects.toThrow();
    expect(cb.getState()).toBe("OPEN");

    // Advance past cooldown
    clock += 5_000;
    expect(cb.getState()).toBe("HALF_OPEN");

    const res = await cb.execute(() => Promise.resolve("recovered"));
    expect(res).toBe("recovered");
    expect(cb.getState()).toBe("CLOSED");
    expect(cb.getStats().failureCount).toBe(0);
  });

  it("re-opens immediately if a HALF_OPEN probe fails", async () => {
    let clock = 1000;
    const cb = new CircuitBreaker("test-api", {
      failureThreshold: 1,
      resetTimeoutMs: 5_000,
      now: () => clock,
    });

    await expect(cb.execute(() => Promise.reject(new Error("down")))).rejects.toThrow();
    clock += 5_000;
    expect(cb.getState()).toBe("HALF_OPEN");

    await expect(cb.execute(() => Promise.reject(new Error("still down")))).rejects.toThrow();
    expect(cb.getState()).toBe("OPEN");
  });
});

describe("TokenBucketRateLimiter", () => {
  it("allows burst up to capacity and refills over time", () => {
    let clock = 0;
    const limiter = new TokenBucketRateLimiter({
      capacity: 3,
      refillPerSecond: 1,
      now: () => clock,
    });

    expect(limiter.tryConsume()).toBe(true);
    expect(limiter.tryConsume()).toBe(true);
    expect(limiter.tryConsume()).toBe(true);
    expect(limiter.tryConsume()).toBe(false);
    expect(limiter.getAvailableTokens()).toBe(0);

    // Advance 2 seconds -> 2 tokens refilled
    clock += 2000;
    expect(limiter.getAvailableTokens()).toBe(2);
    expect(limiter.tryConsume()).toBe(true);
    expect(limiter.tryConsume()).toBe(true);
    expect(limiter.tryConsume()).toBe(false);
  });

  it("caps refilled tokens at capacity", () => {
    let clock = 0;
    const limiter = new TokenBucketRateLimiter({
      capacity: 5,
      refillPerSecond: 10,
      now: () => clock,
    });

    limiter.tryConsume(2);
    clock += 60_000;
    expect(limiter.getAvailableTokens()).toBe(5);
  });
});

describe("RequestDeduplicator", () => {
  it("coalesces concurrent calls with the same key into a single execution", async () => {
    const dedup = new RequestDeduplicator();
    let calls = 0;

    const fetcher = () =>
      new Promise<string>((resolve) => {
        calls += 1;
        setTimeout(() => resolve("shared-result"), 10);
      });

    const [a, b, c] = await Promise.all([
      dedup.run("materials:user1", fetcher),
      dedup.run("materials:user1", fetcher),
      dedup.run("materials:user1", fetcher),
    ]);

    expect(calls).toBe(1);
    expect([a, b, c]).toEqual(["shared-result", "shared-result", "shared-result"]);
    expect(dedup.size()).toBe(0);
  });

  it("cleans up key on rejection so subsequent retries execute freshly", async () => {
    const dedup = new RequestDeduplicator();
    await expect(
      dedup.run("k", () => Promise.reject(new Error("transient"))),
    ).rejects.toThrow("transient");

    expect(dedup.size()).toBe(0);
    const next = await dedup.run("k", () => Promise.resolve("fresh"));
    expect(next).toBe("fresh");
  });
});

describe("retryWithBackoff", () => {
  it("retries transient failures with exponential jitter and succeeds", async () => {
    const delays: number[] = [];
    const fn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("503"))
      .mockRejectedValueOnce(new Error("429"))
      .mockResolvedValueOnce("success");

    const result = await retryWithBackoff(fn, {
      retries: 3,
      baseDelayMs: 100,
      maxDelayMs: 1000,
      random: () => 0.5,
      sleep: async (ms) => {
        delays.push(ms);
      },
    });

    expect(result).toBe("success");
    expect(fn).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([50, 100]);
  });

  it("stops immediately when shouldRetry returns false", async () => {
    const fn = vi.fn().mockRejectedValue(new Error("400 Bad Request"));
    await expect(
      retryWithBackoff(fn, {
        retries: 3,
        shouldRetry: () => false,
        sleep: async () => {},
      }),
    ).rejects.toThrow("400 Bad Request");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
