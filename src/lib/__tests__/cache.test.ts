import { describe, it, expect, beforeEach, vi } from "vitest";
import { CacheManager } from "@/lib/cache";

describe("CacheManager", () => {
  beforeEach(() => {
    CacheManager.clear();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("stores and retrieves values within TTL", () => {
    CacheManager.set("materials_user1", [{ id: "1", title: "Linear Algebra" }], 60_000);
    const result = CacheManager.get("materials_user1");
    expect(result).toEqual([{ id: "1", title: "Linear Algebra" }]);
  });

  it("returns null for expired entries when online", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    CacheManager.set("short_lived", { ok: true }, -10);
    expect(CacheManager.get("short_lived")).toBeNull();
  });

  it("preserves stale entries when offline for uninterrupted reading", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    CacheManager.set("offline_doc", { title: "Physics Notes" }, -10);
    expect(CacheManager.get("offline_doc", true)).toEqual({ title: "Physics Notes" });
  });

  it("getOfflineBackup returns data regardless of TTL", () => {
    CacheManager.set("backup_key", { content: "Saved offline" }, -1000);
    expect(CacheManager.getOfflineBackup("backup_key")).toEqual({ content: "Saved offline" });
  });

  it("invalidates all keys matching a prefix and dispatches update event", () => {
    const listener = vi.fn();
    window.addEventListener("materials:updated", listener);

    CacheManager.set("materials_a", [1], 60_000);
    CacheManager.set("materials_b", [2], 60_000);
    CacheManager.set("other_key", [3], 60_000);

    CacheManager.invalidate("materials_");

    expect(CacheManager.get("materials_a")).toBeNull();
    expect(CacheManager.get("materials_b")).toBeNull();
    expect(CacheManager.get("other_key")).toEqual([3]);
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener("materials:updated", listener);
  });
});
