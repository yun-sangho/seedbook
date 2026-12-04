import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { ACCOUNT_HEADER } from "@seedbook/domain/account-header";
import { testDatabaseUrl } from "@test/db/test-database-url";
import { openTestDb } from "@test/db/test-db";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { BUILD_1_0_0_CALLS, type CompatCall, type CompatContext } from "./build-1.0.0";
import { BUILD_1_0_0_7_CALLS } from "./build-1.0.0-7";
import { mismatches } from "./shape";

/**
 * 지원 빌드 iOS 1.0.0(6)·(7) 내장 번들이 보내는 동기화 밖 요청(`build-1.0.0.ts`·`build-1.0.0-7.ts`)을 **지금 서버**(`createApp()` + 테스트 DB)에
 * 순서대로 재생해, 앱이 기대는 상태 코드와 읽는 응답 키가 그대로인지 본다. 실패하면 서버가 이 빌드를 깨뜨린
 * 것이다 — 사본을 고치지 말고 서버를 확장만 하는 방향으로 고친다 (루트 `AGENTS.md` "API 호환 규칙").
 *
 * - 세션: better-auth 대신 bearer 토큰 → 테스트가 만든 세션 행으로 답한다. 동의 확인(`resolveUserId`)은 진짜다.
 * - 외부 연동: 실시간 시세는 끄고(종가만), Apple code 교환은 재생하지 않는다 (`skipReplay`).
 */

// 라우트가 쓰는 공용 `db` 를 테스트 DB 로 (처음 쿼리 때 연결한다).
process.env.DATABASE_URL = testDatabaseUrl();

const sessions = vi.hoisted(() => new Map<string, { userId: string; sessionId: string }>());
vi.mock("@server/lib/auth", () => ({
  isAppleSignInEnabled: false,
  appleTokenClient: null,
  auth: {
    handler: async () => new Response("auth"),
    api: {
      getSession: async ({ headers }: { headers: Headers }) => {
        const token = headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
        const found = sessions.get(token);
        return found ? { user: { id: found.userId }, session: { id: found.sessionId } } : null;
      },
    },
  },
}));
vi.mock("@server/lib/stock-quotes/load-quotes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@server/lib/stock-quotes/load-quotes")>()),
  loadQuotes: async () => new Map(),
}));

const { createApp } = await import("@server/app");
const { db, createTestUser, close } = openTestDb();

const suffix = randomUUID().replace(/-/g, "").slice(0, 5).toUpperCase();
const STOCK = { market: "KOSPI", ticker: `Q${suffix}`, name: `호환확인${suffix}` };
/** 2026-11-27 KST 자정. */
const PRICE_DATE = new Date("2026-11-26T15:00:00.000Z");

/** 빌드마다 따로 만드는 사용자 — 재생 마지막의 동의 거부가 계정을 지울 수 있다. */
interface CompatUser {
  token: string;
  userId: string;
  /** 앱이 동기화로 서버에 올린 계좌 (계좌 기록은 이 사용자의 계좌 것만 받는다). */
  accountId: string;
}

async function createCompatUser(): Promise<CompatUser> {
  const userId = await createTestUser();
  const sessionId = `compat-${randomUUID()}`;
  const token = `compat-token-${randomUUID()}`;
  const accountId = randomUUID();
  const now = new Date();
  await db.insert(schema.session).values({
    id: sessionId,
    token,
    userId,
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    createdAt: now,
    updatedAt: now,
  });
  sessions.set(token, { userId, sessionId });
  await db.insert(schema.investmentAccount).values({
    id: accountId,
    userId,
    accountName: "계좌",
    accountKind: "general",
    color: "#000000",
    changeSeq: 1,
  });
  return { token, userId, accountId };
}

beforeAll(async () => {
  await db.insert(schema.stock).values({ ...STOCK, securityType: "stock" });
  await db.insert(schema.stockPrice).values({
    stockMarket: STOCK.market,
    stockTicker: STOCK.ticker,
    date: PRICE_DATE,
    open: 70000,
    high: 72000,
    low: 69000,
    close: 71200,
    volume: 1000,
  });
});

afterAll(async () => {
  const stockRow = and(
    eq(schema.stockPrice.stockMarket, STOCK.market),
    eq(schema.stockPrice.stockTicker, STOCK.ticker)
  );
  await db.delete(schema.stockPrice).where(stockRow);
  await db
    .delete(schema.stock)
    .where(and(eq(schema.stock.market, STOCK.market), eq(schema.stock.ticker, STOCK.ticker)));
  await close();
});

const BUILDS: ReadonlyArray<readonly [string, readonly CompatCall[]]> = [
  ["iOS 1.0.0(6)", BUILD_1_0_0_CALLS],
  ["iOS 1.0.0(7)", BUILD_1_0_0_7_CALLS],
];

describe.each(BUILDS)(
  "%s requests replayed against this server (sync excluded)",
  (_build, calls) => {
    it("answers every call with the status and fields the app relies on", async () => {
      const { token, userId, accountId } = await createCompatUser();
      const app = createApp({ rateLimiter: null });
      const ctx: CompatContext = {
        responses: {},
        stock: STOCK,
        accountId,
        installId: randomUUID(),
      };
      const problems: string[] = [];

      for (const call of calls) {
        if (call.skipReplay) continue;
        const path = typeof call.path === "function" ? call.path(ctx) : call.path;
        const body = call.bodyFrom ? call.bodyFrom(ctx) : call.body;
        const headers: Record<string, string> = { authorization: `Bearer ${token}` };
        if (call.account) headers[ACCOUNT_HEADER] = userId;
        if (body !== undefined) headers["content-type"] = "application/json";

        const response = await app.request(path, {
          method: call.method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        if (response.status !== call.status) {
          problems.push(
            `${call.name} ${call.method} ${path}: 상태 ${response.status} (앱은 ${call.status} 를 기대) ${text.slice(0, 200)}`
          );
          continue;
        }
        if (!text) continue;
        const json: unknown = JSON.parse(text);
        ctx.responses[call.name] = json;
        if (call.response) {
          for (const problem of mismatches(json, call.response)) {
            problems.push(`${call.name} ${call.method} ${path}: ${problem}`);
          }
        }
      }

      expect(problems).toEqual([]);
    });
  }
);

describe("retired value record APIs (1.0.0(6) still calls them)", () => {
  it("옛 기록 API 가 1.0.0(6) 이 기대하는 응답을 준다 — upload succeeds, the list is empty", async () => {
    const { token, userId, accountId } = await createCompatUser();
    const app = createApp({ rateLimiter: null });
    const headers = {
      authorization: `Bearer ${token}`,
      [ACCOUNT_HEADER]: userId,
      "content-type": "application/json",
    };
    // 동의 전에는 데이터 API 가 401 이다 — 앱처럼 화면이 보여 준 버전에 동의한다.
    const pending = (await (await app.request("/api/me/consents", { headers })).json()) as {
      documents: Array<{ document: string; version: string }>;
    };
    await app.request("/api/me/consents", {
      method: "POST",
      headers,
      body: JSON.stringify({
        versions: Object.fromEntries(pending.documents.map((d) => [d.document, d.version])),
      }),
    });
    const upload = BUILD_1_0_0_CALLS.find((call) => call.name === "account-snapshots-save");
    const body = upload?.bodyFrom?.({ responses: {}, stock: STOCK, accountId, installId: "" });

    const posted = await app.request("/api/account-snapshots", {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    const listed = await app.request("/api/account-snapshots", { headers });

    expect(posted.status).toBe(200);
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ snapshots: [] });
  });
});
