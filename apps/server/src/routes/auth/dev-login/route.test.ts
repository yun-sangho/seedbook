import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// DB 는 경계라 mock 한다. 시나리오 사용자 보장 함수만 대체하고 세션 토큰 규칙은 실제 값을 쓴다.
const ensureScenario = vi.fn();
const resetScenario = vi.fn();
vi.mock("@server/dev-scenarios/seed", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@server/dev-scenarios/seed")>();
  return { ...actual, ensureScenario, resetScenario };
});

const { GET, POST } = await import("./route");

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
      device: { driftSince: name === "drifting" ? { p1: "2026-11-27T15:00:00.000Z" } : {} },
    });
    ensureScenario.mockReset();
    ensureScenario.mockImplementation(scenarioUser);
    resetScenario.mockReset();
    resetScenario.mockImplementation(scenarioUser);
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret");
    vi.stubEnv("DATABASE_URL", "postgresql://seedbook@127.0.0.1:5432/seedbook_s4");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("signs in as the dev user, from its first state, when no scenario is chosen", async () => {
    const res = await POST(post());

    expect(resetScenario).toHaveBeenCalledWith(expect.anything(), "dev");
    expect(res.status).toBe(200);
    expect(res.headers.get("Set-Cookie")).toContain(
      "better-auth.session_token=dev-session-token-v1."
    );
  });

  it("signs in as the chosen scenario user, from its first state", async () => {
    const res = await POST(post({ scenario: "drifting" }));

    expect(resetScenario).toHaveBeenCalledWith(expect.anything(), "drifting");
    expect(ensureScenario).not.toHaveBeenCalled();
    expect(cookieValueOf(res)).toMatch(/^dev-session-token-drifting\./);
  });

  it("hands the scenario's device-only state to the app (the drift start for wilting)", async () => {
    const res = await POST(post({ scenario: "drifting" }));

    expect(await res.json()).toEqual({
      device: { driftSince: { p1: "2026-11-27T15:00:00.000Z" } },
    });
  });

  it("does not reset an unknown scenario", async () => {
    const res = await POST(post({ scenario: "nope" }));

    expect(res.status).toBe(400);
    expect(resetScenario).not.toHaveBeenCalled();
  });

  it("rejects an unknown scenario without a cookie", async () => {
    const res = await POST(post({ scenario: "nope" }));

    expect(res.status).toBe(400);
    expect(ensureScenario).not.toHaveBeenCalled();
    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("also hands the signed token to the native app as a bearer session token", async () => {
    const res = await POST(post());

    expect(res.headers.get("set-auth-token")).toBe(cookieValueOf(res));
    expect(cookieValueOf(res)).toMatch(/^dev-session-token-v1\./);
  });

  it("returns 500 without a cookie when the scenario user cannot be ensured", async () => {
    resetScenario.mockRejectedValue(new Error("connection refused"));

    const res = await POST(post());

    expect(res.status).toBe(500);
    expect(res.headers.get("Set-Cookie")).toBeNull();
  });

  it("refuses a database that is not a local dev database", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@aws-0.pooler.supabase.com:5432/postgres");

    const res = await POST(post());

    expect(res.status).toBe(500);
    expect(ensureScenario).not.toHaveBeenCalled();
    expect(resetScenario).not.toHaveBeenCalled();
  });

  it("never resets on a database that is not a local dev database", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@aws-0.pooler.supabase.com:5432/postgres");

    const res = await POST(post({ scenario: "new-user" }));

    expect(res.status).toBe(500);
    expect(resetScenario).not.toHaveBeenCalled();
  });
});

describe("GET /api/auth/dev-login", () => {
  it("lists the scenarios, the default first", async () => {
    const res = await GET();
    const body = (await res.json()) as { scenarios: { name: string; label: string }[] };

    expect(res.status).toBe(200);
    expect(body.scenarios[0]?.name).toBe("dev");
    expect(body.scenarios.map((s) => s.name)).toContain("new-user");
  });
});
