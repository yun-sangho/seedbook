import { describe, expect, it } from "vitest";
import {
  clientAddress,
  createKeyHasher,
  createRateLimiter,
  MULTIPLE_CLIENTS,
  RATE_LIMITS,
  rateLimitEnabled,
  ruleFor,
  sessionCredential,
  TokenBuckets,
  UNKNOWN_CLIENT,
} from "./rate-limit";

const request = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/x", { headers });

describe("TokenBuckets", () => {
  it("lets a key use its whole burst, then refuses with seconds until the next token", () => {
    const buckets = new TokenBuckets({ burst: 3, perSecond: 0.5 }, () => 0);

    for (let i = 0; i < 3; i++) expect(buckets.take("a")).toEqual({ ok: true });
    expect(buckets.take("a")).toEqual({ ok: false, retryAfterSeconds: 2 });
  });

  it("refills over time", () => {
    let now = 0;
    const buckets = new TokenBuckets({ burst: 1, perSecond: 1 }, () => now);

    buckets.take("a");
    expect(buckets.take("a").ok).toBe(false);
    now = 1000;
    expect(buckets.take("a").ok).toBe(true);
  });

  it("keeps keys apart", () => {
    const buckets = new TokenBuckets({ burst: 1, perSecond: 1 }, () => 0);

    buckets.take("a");
    expect(buckets.take("b").ok).toBe(true);
  });

  it("drops buckets that have refilled once a minute has passed", () => {
    let now = 0;
    const buckets = new TokenBuckets({ burst: 2, perSecond: 1 }, () => now);
    buckets.take("idle");
    expect(buckets.size).toBe(1);

    now = 60_000;
    buckets.take("other");
    expect(buckets.size).toBe(1);
  });

  it("keeps buckets that are still refilling", () => {
    let now = 0;
    const buckets = new TokenBuckets({ burst: 10, perSecond: 0.01 }, () => now);
    buckets.take("busy");

    now = 60_000;
    buckets.take("other");
    expect(buckets.size).toBe(2);
  });
});

describe("clientAddress", () => {
  it("uses the single X-Forwarded-For value", () => {
    expect(clientAddress(request({ "x-forwarded-for": " 203.0.113.7 " }))).toBe("203.0.113.7");
  });

  it("puts requests with several X-Forwarded-For values in one bucket", () => {
    expect(clientAddress(request({ "x-forwarded-for": "198.51.100.1, 203.0.113.7" }))).toBe(
      MULTIPLE_CLIENTS
    );
    expect(clientAddress(request({ "x-forwarded-for": "198.51.100.2, 203.0.113.7" }))).toBe(
      MULTIPLE_CLIENTS
    );
  });

  it("puts requests without the header in one bucket", () => {
    expect(clientAddress(request())).toBe(UNKNOWN_CLIENT);
  });
});

describe("sessionCredential", () => {
  it("reads the bearer token", () => {
    expect(sessionCredential(request({ authorization: "Bearer abc" }))).toBe("Bearer abc");
  });

  it("reads the session cookie, with or without the secure prefix", () => {
    expect(
      sessionCredential(request({ cookie: "a=1; __Secure-better-auth.session_token=tok; b=2" }))
    ).toBe("tok");
    expect(sessionCredential(request({ cookie: "better-auth.session_token=tok2" }))).toBe("tok2");
  });

  it("is null without either", () => {
    expect(sessionCredential(request({ cookie: "a=1" }))).toBeNull();
  });
});

describe("createKeyHasher", () => {
  it("does not keep the address in the key", () => {
    const key = createKeyHasher()("ip:203.0.113.7");
    expect(key).not.toContain("203.0.113");
    expect(key).toMatch(/^[0-9a-f]{32}$/);
  });

  it("gives different keys in different processes", () => {
    expect(createKeyHasher()("ip:203.0.113.7")).not.toBe(createKeyHasher()("ip:203.0.113.7"));
  });
});

describe("ruleFor", () => {
  it("limits the unauthenticated bundle and health routes", () => {
    for (const path of [
      "/api/health/deep",
      "/api/app-bundle/latest",
      "/api/app-bundle/files/abc",
      "/api/app-bundle/reports",
    ]) {
      expect(ruleFor(path), path).not.toBeNull();
    }
  });

  it("limits signed-in sync and stock routes", () => {
    expect(ruleFor("/api/sync/v2/push")).not.toBeNull();
    expect(ruleFor("/api/stocks/search")).not.toBeNull();
  });

  it("leaves better-auth, /api/health and other routes alone", () => {
    for (const path of ["/api/auth/sign-in/social", "/api/health", "/api/app-config"]) {
      expect(ruleFor(path), path).toBeNull();
    }
  });
});

describe("createRateLimiter", () => {
  const limits = { ...RATE_LIMITS, user: { burst: 2, perSecond: 1 } };

  it("limits signed-in routes per session", () => {
    const limiter = createRateLimiter({ limits, now: () => 0 });
    const as = (token: string) => request({ authorization: `Bearer ${token}` });

    expect(limiter.check(as("a"), "/api/sync/v2/pull")).toBeNull();
    expect(limiter.check(as("a"), "/api/stocks/prices")).toBeNull();
    expect(limiter.check(as("a"), "/api/sync/v2/pull")).toEqual({ retryAfterSeconds: 1 });
    expect(limiter.check(as("b"), "/api/sync/v2/pull")).toBeNull();
  });

  it("also counts signed-in routes per address, whatever the token", () => {
    const limiter = createRateLimiter({
      limits: { ...RATE_LIMITS, userIp: { burst: 2, perSecond: 1 } },
      now: () => 0,
    });
    const from = (token: string) =>
      request({ authorization: `Bearer ${token}`, "x-forwarded-for": "203.0.113.7" });

    limiter.check(from("a"), "/api/sync/v2/pull");
    limiter.check(from("b"), "/api/sync/v2/pull");
    expect(limiter.check(from("c"), "/api/sync/v2/pull")).not.toBeNull();
  });

  it("passes routes without a rule", () => {
    const limiter = createRateLimiter({
      limits: { ...RATE_LIMITS, healthDeep: { burst: 0, perSecond: 1 } },
    });
    expect(limiter.check(request(), "/api/app-config")).toBeNull();
  });
});

describe("rateLimitEnabled", () => {
  it("is on in production and off in dev and test", () => {
    expect(rateLimitEnabled({ NODE_ENV: "production" })).toBe(true);
    expect(rateLimitEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(rateLimitEnabled({ NODE_ENV: "test" })).toBe(false);
  });

  it("follows RATE_LIMIT=on|off", () => {
    expect(rateLimitEnabled({ NODE_ENV: "production", RATE_LIMIT: "off" })).toBe(false);
    expect(rateLimitEnabled({ NODE_ENV: "development", RATE_LIMIT: "on" })).toBe(true);
  });
});
