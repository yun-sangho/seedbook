import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// DB 는 경계라 mock 한다. 시나리오 사용자 보장 함수만 대체하고 세션 토큰 규칙은 실제 값을 쓴다.
const ensureScenario = vi.fn();
const resetScenario = vi.fn();
vi.mock("@web/server/dev-scenarios/seed", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@web/server/dev-scenarios/seed")>();
  return { ...actual, ensureScenario, resetScenario };
});

// route 는 NODE_ENV 를 모듈 로드 시점에 읽으므로 env 를 바꾼 뒤 새로 import 한다.
async function loadRoute() {
  vi.resetModules();
  return import("./route");
}

const post = (body?: unknown) =>
  new Request("http://localhost/api/auth/dev-login", {
    method: "POST",
    ...(body === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });

const cookieValueOf = (res: Response) =>
  decodeURIComponent(
    (res.headers.get("Set-Cookie") ?? "").split(";")[0]?.split("=").slice(1).join("=") ?? ""
  );

describe("POST /api/auth/dev-login", () => {
  beforeEach(() => {
    const scenarioUser = async (_db: unknown, name: string) => ({
      name,
      userId: `dev-${name}-1`,
      sessionToken: name === "dev" ? "dev-session-token-v1" : `dev-session-token-${name}`,
    });
    ensureScenario.mockReset();
    ensureScenario.mockImplementation(scenarioUser);
    resetScenario.mockReset();
    resetScenario.mockImplementation(scenarioUser);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret");
    vi.stubEnv("DATABASE_URL", "postgresql://seedbook@127.0.0.1:5432/seedbook_s4");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("signs in as the existing dev user when no scenario is chosen", async () => {
    const { POST } = await loadRoute();

    const res = await POST(post());

    expect(ensureScenario).toHaveBeenCalledWith(expect.anything(), "dev");
    expect(res.status).toBe(204);
    expect(res.headers.get("Set-Cookie")).toContain(
      "better-auth.session_token=dev-session-token-v1."
    );
  });

  it("signs in as the chosen scenario user", async () => {
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "drifting" }));

    expect(ensureScenario).toHaveBeenCalledWith(expect.anything(), "drifting");
    expect(cookieValueOf(res)).toMatch(/^dev-session-token-drifting\./);
  });

  it("keeps the scenario as it is unless asked to reset it", async () => {
    const { POST } = await loadRoute();

    await POST(post({ scenario: "new-user" }));

    expect(resetScenario).not.toHaveBeenCalled();
  });

  it("resets the chosen scenario to its first state before signing in when asked", async () => {
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "new-user", reset: true }));

    expect(resetScenario).toHaveBeenCalledWith(expect.anything(), "new-user");
    expect(ensureScenario).not.toHaveBeenCalled();
    expect(res.status).toBe(204);
    expect(cookieValueOf(res)).toMatch(/^dev-session-token-new-user\./);
  });

  it("does not reset an unknown scenario", async () => {
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "nope", reset: true }));

    expect(res.status).toBe(400);
    expect(resetScenario).not.toHaveBeenCalled();
  });

  it("rejects an unknown scenario without a cookie", async () => {
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "nope" }));

    expect(res.status).toBe(400);
    expect(ensureScenario).not.toHaveBeenCalled();
    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("also hands the signed token to the native app as a bearer session token", async () => {
    const { POST } = await loadRoute();

    const res = await POST(post());

    expect(res.headers.get("set-auth-token")).toBe(cookieValueOf(res));
    expect(cookieValueOf(res)).toMatch(/^dev-session-token-v1\./);
  });

  it("returns 500 without a cookie when the scenario user cannot be ensured", async () => {
    ensureScenario.mockRejectedValue(new Error("connection refused"));
    const { POST } = await loadRoute();

    const res = await POST(post());

    expect(res.status).toBe(500);
    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("refuses a database that is not a local dev database", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@aws-0.pooler.supabase.com:5432/postgres");
    const { POST } = await loadRoute();

    const res = await POST(post());

    expect(res.status).toBe(500);
    expect(ensureScenario).not.toHaveBeenCalled();
  });

  it("never resets on a database that is not a local dev database", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@aws-0.pooler.supabase.com:5432/postgres");
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "new-user", reset: true }));

    expect(res.status).toBe(500);
    expect(resetScenario).not.toHaveBeenCalled();
  });

  it("is a 404 outside development and never touches the DB", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "drifting" }));

    expect(res.status).toBe(404);
    expect(ensureScenario).not.toHaveBeenCalled();
  });

  it("is a 404 outside development even when asked to reset", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { POST } = await loadRoute();

    const res = await POST(post({ scenario: "new-user", reset: true }));

    expect(res.status).toBe(404);
    expect(resetScenario).not.toHaveBeenCalled();
  });
});

describe("GET /api/auth/dev-login", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists the scenarios in development, the default first", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const { GET } = await loadRoute();

    const res = await GET();
    const body = (await res.json()) as { scenarios: { name: string; label: string }[] };

    expect(res.status).toBe(200);
    expect(body.scenarios[0]?.name).toBe("dev");
    expect(body.scenarios.map((s) => s.name)).toContain("new-user");
  });

  it("is a 404 outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { GET } = await loadRoute();

    expect((await GET()).status).toBe(404);
  });
});
