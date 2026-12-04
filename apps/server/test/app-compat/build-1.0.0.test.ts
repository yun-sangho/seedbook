import { describe, expect, it, vi } from "vitest";
import { BUILD_1_0_0_CALLS, type CompatContext } from "./build-1.0.0";
import { BUILD_1_0_0_7_CALLS } from "./build-1.0.0-7";

// better-auth 를 띄우지 않는다 — 라우트 표만 본다.
vi.mock("@server/lib/auth", () => ({ auth: { handler: async () => new Response("auth") } }));

const { createApp } = await import("@server/app");

/** 경로를 만들 값 (라우트가 붙어 있는지만 보니 실제 값일 필요는 없다). */
const CONTEXT: CompatContext = {
  responses: { copy: { version: "v" } },
  stock: { market: "KOSPI", ticker: "005930", name: "삼성전자" },
  accountId: "3f1c2a9e-8b4d-4e6f-9a1b-2c3d4e5f6a7b",
  installId: "0b4c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d",
};

/** Hono 라우트 경로(`/api/legal/:document/versions`) → 정규식. */
const routePattern = (path: string) =>
  new RegExp(`^${path.replace(/:\w+/g, "[^/]+").replace(/\*$/, ".*")}$`);

const BUILDS = [
  ["iOS 1.0.0(6)", BUILD_1_0_0_CALLS],
  ["iOS 1.0.0(7)", BUILD_1_0_0_7_CALLS],
] as const;

describe.each(BUILDS)("%s API surface (sync excluded)", (_build, calls) => {
  const routes = createApp({ rateLimiter: null })
    .routes.filter((route) => route.method !== "ALL" && !route.path.endsWith("*"))
    .map((route) => ({ method: route.method, pattern: routePattern(route.path) }));

  it.each(calls.map((call) => [call.name, call] as const))("still mounts %s", (_name, call) => {
    const url = typeof call.path === "function" ? call.path(CONTEXT) : call.path;
    const pathname = new URL(url, "http://localhost").pathname;
    expect(
      routes.some((route) => route.method === call.method && route.pattern.test(pathname)),
      `${call.method} ${pathname}`
    ).toBe(true);
  });
});
