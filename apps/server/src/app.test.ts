import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { MAX_PUSH_BYTES } from "@seedbook/domain";
import { describe, expect, it, vi } from "vitest";

// better-auth 를 실제로 띄우지 않는다 — `/api/auth/*` 가 auth.handler 로 가는지만 본다.
const authHandler = vi.hoisted(() => vi.fn(async (_request: Request) => new Response("auth")));
vi.mock("@server/lib/auth", () => ({ auth: { handler: authHandler } }));
// DB 를 붙이지 않는다 — `/api/health/deep` 이 DB 를 못 읽으면 503 으로 답하는지만 본다.
vi.mock("@server/health/deep-health", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@server/health/deep-health")>()),
  lastJobDoneAt: async () => {
    throw new Error("no database in this test");
  },
}));

const { app, createApp, ROUTES, serverVersion } = await import("./app");
const { createRateLimiter, RATE_LIMITS } = await import("./lib/rate-limit");
const { DEV_ROUTES } = await import("./dev-routes");

const ROUTES_DIR = resolve(__dirname, "routes");

/** `routes/` 아래 `route.ts` 파일 → `/api` 아래 경로 (`[id]` → `:id`). */
function routeFilePaths(dir = ROUTES_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return routeFilePaths(full);
    if (entry.name !== "route.ts") return [];
    const segments = relative(ROUTES_DIR, dir).split("/");
    return [`/${segments.map((s) => s.replace(/^\[(.+)\]$/, ":$1")).join("/")}`];
  });
}

describe("route table", () => {
  it("mounts every route file once, in production or dev only", () => {
    const mounted = [...ROUTES, ...DEV_ROUTES].map(([path]) => path);
    expect([...mounted].sort()).toEqual(routeFilePaths().sort());
    expect(new Set(mounted).size).toBe(mounted.length);
  });

  it("names path parameters the way each route reads them", () => {
    for (const [path] of [...ROUTES, ...DEV_ROUTES]) {
      const params = [...path.matchAll(/:(\w+)/g)].map((match) => match[1]);
      if (params.length === 0) continue;
      const file = resolve(ROUTES_DIR, `.${path.replace(/:(\w+)/g, "[$1]")}`, "route.ts");
      const source = readFileSync(file, "utf8");
      // 매개변수를 읽지 않는 라우트(지운 v1 의 426 등)는 이름과 상관없다.
      if (!source.includes("params")) continue;
      for (const name of params) expect(source).toContain(`params: Promise<{ ${name}: string }>`);
    }
  });
});

describe("app", () => {
  it("answers /api/health with the build sha", async () => {
    const response = await app.request("/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, version: serverVersion() });
  });

  it("answers /api/health/deep with 503 and no error text when the database is down", async () => {
    const response = await app.request("/api/health/deep");
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toMatchObject({ ok: false, db: "down" });
    expect(JSON.stringify(body)).not.toContain("no database");
  });

  it("reports the image sha, or dev locally", () => {
    expect(serverVersion({ SEEDBOOK_APP_BUILD: "abc123" })).toBe("abc123");
    expect(serverVersion({})).toBe("dev");
  });

  it("passes path parameters to the route", async () => {
    const response = await app.request("/api/legal/unknown-document");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not found" });
  });

  it("answers retired sync v1 endpoints with 426", async () => {
    const response = await app.request("/api/storage/investments", { method: "PUT" });
    expect(response.status).toBe(426);
  });

  it("sends /api/auth/* to better-auth", async () => {
    const response = await app.request("/api/auth/callback/kakao?code=x");
    expect(await response.text()).toBe("auth");
    expect(authHandler).toHaveBeenCalledOnce();
  });

  it("keeps the dev login off better-auth on the dev server", async () => {
    authHandler.mockClear();
    const response = await createApp({ devRoutes: DEV_ROUTES }).request("/api/auth/dev-login");
    expect(response.status).toBe(200);
    expect(authHandler).not.toHaveBeenCalled();
  });

  it("answers unknown paths with a JSON 404", async () => {
    const response = await app.request("/api/nope");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not found" });
  });
});

describe("CORS", () => {
  it("answers a native app preflight with 204 and the allowed headers", async () => {
    const response = await app.request("/api/sync/v2/push", {
      method: "OPTIONS",
      headers: {
        origin: "capacitor://localhost",
        "access-control-request-headers": "authorization, content-type, x-seedbook-account",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
    expect(response.headers.get("access-control-allow-headers")).toBe(
      "authorization, content-type, x-seedbook-account"
    );
  });

  it("adds CORS headers to a native app response", async () => {
    const response = await app.request("/api/health", {
      headers: { origin: "https://localhost" },
    });
    expect(response.headers.get("access-control-allow-origin")).toBe("https://localhost");
    expect(response.headers.get("access-control-expose-headers")).toBe("set-auth-token");
  });

  it("adds no CORS headers for other origins", async () => {
    const response = await app.request("/api/health", {
      headers: { origin: "https://evil.example" },
    });
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("request rate limits", () => {
  /** `/api/health/deep` 을 두 번만 받는 앱. */
  const limitedApp = () =>
    createApp({
      rateLimiter: createRateLimiter({
        limits: { ...RATE_LIMITS, healthDeep: { burst: 2, perSecond: 0.1 } },
        now: () => 0,
      }),
    });
  const from = (ip: string, extra: Record<string, string> = {}) => ({
    headers: { "x-forwarded-for": ip, ...extra },
  });

  it("answers 429 with Retry-After once an address uses up its limit", async () => {
    const limited = limitedApp();
    await limited.request("/api/health/deep", from("203.0.113.7"));
    await limited.request("/api/health/deep", from("203.0.113.7"));

    const response = await limited.request("/api/health/deep", from("203.0.113.7"));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("10");
    expect(await response.json()).toEqual({ error: "too many requests" });
  });

  it("keeps other addresses and unlimited routes going", async () => {
    const limited = limitedApp();
    for (let i = 0; i < 3; i++) await limited.request("/api/health/deep", from("203.0.113.7"));

    expect((await limited.request("/api/health/deep", from("198.51.100.1"))).status).not.toBe(429);
    expect((await limited.request("/api/health", from("203.0.113.7"))).status).toBe(200);
  });

  it("keeps CORS headers on a 429 so the native app can read it", async () => {
    const limited = limitedApp();
    const native = from("203.0.113.7", { origin: "capacitor://localhost" });
    for (let i = 0; i < 2; i++) await limited.request("/api/health/deep", native);

    const response = await limited.request("/api/health/deep", native);
    expect(response.status).toBe(429);
    expect(response.headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
  });

  it("is off in tests unless an app is given a limiter", async () => {
    for (let i = 0; i < RATE_LIMITS.healthDeep.burst + 1; i++) {
      expect((await app.request("/api/health/deep", from("203.0.113.7"))).status).not.toBe(429);
    }
  });
});

describe("request body limits", () => {
  const MB = 1024 * 1024;
  const body = (bytes: number) => "x".repeat(bytes);
  /** 길이를 알리지 않고 나눠 보내는 body (`transfer-encoding: chunked` 와 같다). */
  const streamed = (bytes: number) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        const chunk = new Uint8Array(64 * 1024).fill(120);
        for (let sent = 0; sent < bytes; sent += chunk.length) {
          controller.enqueue(chunk.subarray(0, Math.min(chunk.length, bytes - sent)));
        }
        controller.close();
      },
    });
  const post = (path: string, init: { body: BodyInit; headers?: Record<string, string> }) =>
    app.request(path, { method: "POST", duplex: "half", ...init } as RequestInit);

  it("answers 413 to an unauthenticated route over 1MB before reading it", async () => {
    const response = await post("/api/app-bundle/reports", {
      body: body(MB + 1),
      headers: { "content-type": "application/json", "content-length": String(MB + 1) },
    });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "payload too large" });
  });

  it("answers 413 to a streamed body over 1MB without a content-length", async () => {
    const response = await post("/api/app-bundle/reports", { body: streamed(MB + 1) });
    expect(response.status).toBe(413);
  });

  it("keeps big bodies off better-auth", async () => {
    authHandler.mockClear();
    const response = await post("/api/auth/sign-in/social", { body: streamed(2 * MB) });
    expect(response.status).toBe(413);
    expect(authHandler).not.toHaveBeenCalled();
  });

  it("passes a body under the limit to the route as it came", async () => {
    const response = await post("/api/app-bundle/reports", {
      body: JSON.stringify({ bundleId: "nope" }),
      headers: { "content-type": "application/json" },
    });
    expect(response.status).toBe(400);
  });

  it("limits sync push to MAX_PUSH_BYTES", async () => {
    const over = await post("/api/sync/v2/push", { body: streamed(MAX_PUSH_BYTES + 1) });
    expect(over.status).toBe(413);
    // 상한 안이면 라우트가 받는다 (헤더가 없어 라우트가 거절한다).
    const atLimit = await post("/api/sync/v2/push", { body: streamed(MAX_PUSH_BYTES) });
    expect(atLimit.status).not.toBe(413);
  });

  it("lets the operator bundle upload go past 1MB up to the bundle size", async () => {
    const bundle = await post("/api/app-bundle/admin/bundles", { body: streamed(2 * MB) });
    expect(bundle.status).not.toBe(413);
    const tooBig = await post("/api/app-bundle/admin/bundles", { body: streamed(9 * MB) });
    expect(tooBig.status).toBe(413);
  });

  it("keeps CORS headers on a 413 so the native app can read it", async () => {
    const response = await post("/api/app-bundle/reports", {
      body: streamed(MB + 1),
      headers: { origin: "capacitor://localhost" },
    });
    expect(response.status).toBe(413);
    expect(response.headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
  });
});
