import { describe, expect, it } from "vitest";
import { hashPassword, signSession, verifyPassword, verifySession } from "@/server/auth";
import { createRateLimiter } from "@/server/rate-limit";

const SECRET = "s".repeat(40);

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const stored = await hashPassword("juice-boss-2026");
    expect(stored).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(stored).not.toContain("$");
    expect(await verifyPassword("juice-boss-2026", stored)).toBe(true);
    expect(await verifyPassword("juice-boss-2025", stored)).toBe(false);
  });

  it("rejects a malformed stored hash instead of throwing", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "scrypt:zz:zz")).toBe(false);
  });
});

describe("admin session token", () => {
  it("accepts a fresh token", async () => {
    expect(await verifySession(await signSession(SECRET), SECRET)).toBe(true);
  });
  it("rejects a token signed with another secret", async () => {
    expect(await verifySession(await signSession("o".repeat(40)), SECRET)).toBe(false);
  });
  it("rejects an expired token", async () => {
    const old = await signSession(SECRET, new Date(Date.now() - 13 * 3600_000));
    expect(await verifySession(old, SECRET)).toBe(false);
  });
  it("rejects garbage", async () => {
    expect(await verifySession("not.a.token", SECRET)).toBe(false);
    expect(await verifySession(undefined, SECRET)).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks the 6th attempt within the window and resets after it", () => {
    let now = 1_000_000;
    const limit = createRateLimiter(() => now);
    for (let i = 0; i < 5; i++) expect(limit("login:1.2.3.4", 5, 60_000).ok).toBe(true);
    const blocked = limit("login:1.2.3.4", 5, 60_000);
    expect(blocked).toEqual({ ok: false, retryAfterMs: 60_000 });
    expect(limit("login:5.6.7.8", 5, 60_000).ok).toBe(true);
    now += 60_001;
    expect(limit("login:1.2.3.4", 5, 60_000).ok).toBe(true);
  });
});
