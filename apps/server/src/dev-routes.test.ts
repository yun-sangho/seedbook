import { app, ROUTES } from "@server/app";
import { createDevApi, DEV_ROUTES } from "@server/dev-routes";
import { describe, expect, it } from "vitest";

// better-auth 를 mock 하지 않는다 — 운영에서 dev 경로가 better-auth(`/auth/*`)로 넘어가도 404 인지 실제로 본다.
// 404 응답은 DB 를 읽지 않는다.

describe("dev routes in production", () => {
  it("are not in the production route table", () => {
    const production = new Set(ROUTES.map(([path]) => path));
    for (const [path] of DEV_ROUTES) expect(production.has(path)).toBe(false);
  });

  it("answer the dev login with 404", async () => {
    for (const method of ["GET", "POST"]) {
      const response = await app.request("/api/auth/dev-login", {
        method,
        headers: { "content-type": "application/json" },
        ...(method === "POST" ? { body: JSON.stringify({ scenario: "dev" }) } : {}),
      });
      expect(response.status, method).toBe(404);
      expect(response.headers.get("set-cookie"), method).toBeNull();
      expect(response.headers.get("set-auth-token"), method).toBeNull();
    }
  });

  it("answer the sample notifications with 404", async () => {
    const response = await app.request("/api/dev/notifications", { method: "POST" });
    expect(response.status).toBe(404);
  });
});

describe("dev routes on the dev server", () => {
  it("serve the dev login scenario list", async () => {
    const response = await createDevApi().request("/api/auth/dev-login");
    expect(response.status).toBe(200);
    const body = (await response.json()) as { scenarios: { name: string }[] };
    expect(body.scenarios[0]?.name).toBe("dev");
  });
});
