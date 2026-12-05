import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { plantConditionLabel } from "@mobile/features/garden/utils/garden-home";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { liveAccountValue } from "@mobile/features/investments/utils/live-account-value";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { progressOf } from "@mobile/features/portfolio/utils/goal-progress";
import { linkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { accountLossRain } from "@mobile/features/portfolio/utils/plant-season";
import { portfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { sessionResult } from "@mobile/features/rebalancing/utils/rebalancing-result";
import { rebalancingTaskStatus } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { parseBackupFile } from "@mobile/lib/sync/v2/backup";
import { type RecordMap, recordKey } from "@mobile/lib/sync/v2/records";
import {
  composeStore,
  INVESTMENT_STORE,
  PORTFOLIO_STORE,
  REBALANCING_STORE,
} from "@mobile/lib/sync/v2/store-records";
import { queryDriftSince, schema } from "@seedbook/database";
import {
  ACCOUNT_KINDS_BY_COUNTRY,
  LEGACY_ACCOUNT_KINDS,
  type PulledRecord,
  type PullResponse,
  SCHEMA_VERSION,
} from "@seedbook/domain";
import { decodeBackupFile } from "@seedbook/domain/backup-file";
import { kstDateString } from "@seedbook/domain/kst";
import { kstDaysBetween } from "@seedbook/domain/notifications";
import { consentStatus } from "@server/consents/consents";
import { scenarioBackupFile } from "@server/dev-scenarios/backup";
import { DEV_SCENARIOS, type DevScenario, findScenario } from "@server/dev-scenarios/scenarios";
import {
  buildScenario,
  findScenarioUserId,
  resetScenario,
  type ScenarioUser,
  scenarioIdentity,
  scenarioTickers,
} from "@server/dev-scenarios/seed";
import { SEED_PLAN } from "@server/dev-scenarios/seed-plan";
import { loadLegalVersions } from "@server/legal/legal-versions";
import { readStorageMode } from "@server/preferences/storage-mode";
import { readNotificationSettingsOf } from "@server/push/notification-settings";
import { handlePull } from "@server/sync/v2/pull";
import { openTestDb } from "@test/db/test-db";
import { eq, getTableColumns, getTableName, inArray, is, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * 모든 dev 시나리오를 최신 마이그레이션 DB 에 시딩하고, 앱이 읽는 길(동기화 pull → store compose, 약관·저장 방식·
 * 알림 설정 API 의 서버 함수)로 읽어 시나리오가 뜻한 상태인지 본다. 표·레코드 정의가 바뀌었는데 시나리오를
 * 고치지 않으면 여기서 실패한다.
 */

const { db, close } = openTestDb();
// 금요일 12:00 KST — 약관 첫 버전(2026-12-01) 시행 뒤
const now = new Date("2026-12-04T03:00:00Z");

const SEED_DATA = resolve(__dirname, "../../../../packages/database/seed-data");

/** 시나리오가 쓰는 종목·종가만 fixture 에서 넣는다. */
async function seedStocks() {
  const tickers = new Set(DEV_SCENARIOS.flatMap((s) => scenarioTickers(s, now)));
  const stocks = (
    JSON.parse(readFileSync(resolve(SEED_DATA, "stocks.json"), "utf8")) as Array<
      typeof schema.stock.$inferInsert
    >
  ).filter((s) => tickers.has(s.ticker));
  const prices = (
    JSON.parse(readFileSync(resolve(SEED_DATA, "stock-prices.json"), "utf8")) as Array<
      Record<string, string | null>
    >
  ).filter((p) => tickers.has(p.stockTicker as string));
  expect(new Set(stocks.map((s) => s.ticker))).toEqual(tickers);
  await db
    .insert(schema.stock)
    .values(stocks.map((s) => ({ ...s, securityType: s.securityType ?? null, updatedAt: now })))
    .onConflictDoNothing();
  await db
    .insert(schema.stockPrice)
    .values(
      prices.map((p) => ({
        stockMarket: p.stockMarket as string,
        stockTicker: p.stockTicker as string,
        date: new Date(p.date as string),
        open: Number(p.open as string),
        high: Number(p.high as string),
        low: Number(p.low as string),
        close: Number(p.close as string),
        volume: Number(p.volume as string),
        marketCap: p.marketCap === null ? null : Number(p.marketCap as string),
        change: p.change === null ? null : Number(p.change as string),
      }))
    )
    .onConflictDoNothing();
}

async function deleteScenarioUsers() {
  for (const scenario of DEV_SCENARIOS) {
    const userId = await findScenarioUserId(db, scenario.name);
    if (userId) await db.delete(schema.user).where(eq(schema.user.id, userId));
  }
}

const users = new Map<string, ScenarioUser>();
const userOf = (name: string) => users.get(name) as ScenarioUser;

beforeAll(async () => {
  await seedStocks();
  for (const scenario of DEV_SCENARIOS) {
    users.set(scenario.name, await resetScenario(db, scenario.name, now));
  }
});

afterAll(async () => {
  await deleteScenarioUsers();
  await close();
});

const HEADERS = { "x-seedbook-sync": "2", "x-seedbook-schema": String(SCHEMA_VERSION) };

/** 앱의 동기화 pull 로 모두 받는다. */
async function pullAll(userId: string): Promise<PulledRecord[]> {
  const deps = { db, resolveUserId: async () => userId, log: () => {} };
  const records: PulledRecord[] = [];
  let cursor: string | null = null;
  for (;;) {
    const params = new URLSearchParams(cursor ? { cursor } : {});
    const res = await handlePull(
      new Request(`http://localhost/api/sync/v2/pull?${params}`, { headers: HEADERS }),
      deps
    );
    expect(res.status).toBe(200);
    const page = (await res.json()) as PullResponse;
    records.push(...page.records);
    cursor = page.cursor;
    if (!page.hasMore) return records;
  }
}

/** 기기가 pull 결과를 레코드로 받아 store 를 만드는 것과 같다. */
async function appState(name: string) {
  const pulled = await pullAll(userOf(name).userId);
  const map: RecordMap = new Map(
    pulled
      .filter((r) => r.deletedAt === null)
      .map((r) => [
        recordKey(r.type, r.id),
        { type: r.type, id: r.id, parentId: r.parentId, sortKey: r.sortKey, fields: r.fields },
      ])
  );
  return {
    pulled,
    investments: composeStore(INVESTMENT_STORE, map).investments as InvestmentItem[],
    portfolios: composeStore(PORTFOLIO_STORE, map).portfolios as PortfolioItem[],
    sessions: composeStore(REBALANCING_STORE, map).sessions as RebalancingSession[],
  };
}

const scenario = (name: string) => findScenario(name) as DevScenario;

/** 종목마다 마지막 종가 — 앱이 시세로 받는 값과 같다. */
async function latestPrices(): Promise<Map<string, StockPricePoint>> {
  const rows = await db.select().from(schema.stockPrice).orderBy(schema.stockPrice.date);
  const prices = new Map<string, StockPricePoint>();
  for (const row of rows) {
    prices.set(stockPriceKey(row.stockMarket, row.stockTicker), {
      close: Number(row.close),
      date: kstDateString(row.date),
      asOf: row.date.toISOString(),
      kind: "close",
    });
  }
  return prices;
}
const storedScenarios = DEV_SCENARIOS.filter((s) => s.build && s.storage !== "local");

describe.each(DEV_SCENARIOS.map((s) => [s.name, s] as const))("scenario %s", (name, s) => {
  it("signs in with its fixed session token", async () => {
    const session = await db.query.session.findFirst({
      where: (t, { eq }) => eq(t.token, scenarioIdentity(name).sessionToken),
    });
    expect(session?.userId).toBe(userOf(name).userId);
  });

  it("has the consent state of the scenario", async () => {
    const { versions } = await loadLegalVersions(db);
    const status = await consentStatus(db, userOf(name).userId, versions, now);
    expect(status.agreed).toBe(s.consented);
  });

  it("has the storage choice of the scenario", async () => {
    const mode = await readStorageMode(db, userOf(name).userId);
    if (s.storage === null) {
      // 고르지 않았고 쓰던 데이터도 없다 → 앱이 첫 가입 흐름을 연다 (`OnboardingGate`).
      expect(mode).toMatchObject({ chosen: false, inUse: false });
    } else {
      expect(mode).toMatchObject({ storageMode: s.storage, chosen: true });
    }
  });

  it("has a profile only when the scenario set one", async () => {
    const user = await db.query.user.findFirst({
      where: (t, { eq }) => eq(t.id, userOf(name).userId),
    });
    expect(user?.image === null).toBe(s.profile === null);
  });
});

describe.each(storedScenarios.map((s) => [s.name, s] as const))("%s records", (name, s) => {
  it("pulls back exactly the records the scenario built", async () => {
    const { pulled } = await appState(name);
    const { records } = await buildScenario(db, s, userOf(name).userId, now);
    const byKey = (r: { type: string; id: string }) => `${r.type}:${r.id}`;
    expect(pulled.map(byKey).sort()).toEqual(records.map(byKey).sort());
    for (const record of records) {
      const got = pulled.find((p) => byKey(p) === byKey(record));
      expect(got?.fields, byKey(record)).toEqual(record.fields);
      expect(got?.parentId ?? null).toBe(record.parentId);
    }
  });
});

describe.each(storedScenarios.map((s) => [s.name] as const))("%s accounts", (name) => {
  it("are KR accounts of a kind the KR table (or a legacy value) has", async () => {
    const { investments } = await appState(name);
    const allowed: readonly string[] = [
      ...ACCOUNT_KINDS_BY_COUNTRY.KR.kinds,
      ...LEGACY_ACCOUNT_KINDS,
    ];
    for (const a of investments) {
      expect(a.country, a.accountName).toBe("KR");
      expect(allowed, a.accountName).toContain(a.accountKind);
    }
  });
});

describe.each(storedScenarios.map((s) => [s.name] as const))("%s portfolios", (name) => {
  it("only rains where the scenario means it (accounts start with a margin over principal)", async () => {
    const { investments } = await appState(name);
    const prices = await latestPrices();
    const losing = investments.filter((a) => liveAccountValue(a, prices) < a.principal);
    expect(losing.length > 0, "accounts below principal").toBe(
      name === "rain" || name === "plant-conditions"
    );
  });

  it("give every portfolio target weights that add up to 100%", async () => {
    const { portfolios } = await appState(name);
    for (const p of portfolios) {
      const total = p.allocations.reduce((sum, a) => sum + a.targetPercent, 0);
      expect(total, p.name).toBeCloseTo(100);
    }
  });
});

describe("local scenario", () => {
  it("keeps no records on the server", async () => {
    expect(await pullAll(userOf("local").userId)).toEqual([]);
  });

  it("exports a backup file the app can import for that account", async () => {
    const { bytes } = await scenarioBackupFile(db, "local", now);
    const decoded = await decodeBackupFile(bytes);
    if (!decoded.ok) throw new Error(`백업 파일을 열지 못했다: ${decoded.reason}`);
    const parsed = parseBackupFile(decoded.content);
    const { records } = await buildScenario(db, scenario("local"), userOf("local").userId, now);
    expect(parsed).toMatchObject({ kind: "records", schemaVersion: SCHEMA_VERSION });
    expect(parsed.kind === "records" && parsed.records.length).toBe(records.length);
  });
});

describe("scenario states as the app sees them", () => {
  it("empty-pot has a pot without a seed", async () => {
    const { portfolios, investments } = await appState("empty-pot");
    expect(portfolios).toHaveLength(1);
    expect(portfolios[0]?.goals).toEqual([]);
    expect(portfolios[0]?.accountIds).toEqual([investments[0]?.id]);
  });

  it("seed-planted has a seed with a final goal 1.5x the value", async () => {
    const { portfolios, investments } = await appState("seed-planted");
    const value = liveAccountValue(investments[0] as InvestmentItem, await latestPrices());
    const plant = progressOf(portfolios[0] as PortfolioItem);
    expect(plant.growthStage).toBe(0);
    expect(plant.stageGoals.at(-1)).toBeGreaterThanOrEqual(value * 1.5);
    expect(plant.goalAmount).toBe(plant.stageGoals[0]);
    expect(plant.wish).toBe("내 집 마련");
  });

  it("near-goal is at about 98% of the next stage goal, with an earlier finished goal", async () => {
    const { portfolios, investments } = await appState("near-goal");
    const value = liveAccountValue(investments[0] as InvestmentItem, await latestPrices());
    const portfolio = portfolios[0] as PortfolioItem;
    const plant = progressOf(portfolio);
    expect(plant.growthStage).toBe(2);
    expect(plant.season).toBe(2);
    expect(value / (plant.goalAmount as number)).toBeGreaterThan(0.95);
    expect(value / (plant.goalAmount as number)).toBeLessThan(1);
    // 지난 목표 하나 — 수확함, 그때 소원은 "했어요".
    const [past] = portfolio.goals.filter((g) => g.endedAt !== null);
    expect(past?.seq).toBe(1);
    expect(past?.wishes.map((w) => [w.text, w.doneAt !== null])).toEqual([["비상금 모으기", true]]);
  });

  it("drifting plants have drifted 7, 14 and 28 days by the drift lines in the records", async () => {
    const { portfolios } = await appState("drifting");
    expect(portfolios.every((p) => progressOf(p).growthStage > 0)).toBe(true);
    const drift = await queryDriftSince(db, userOf("drifting").userId);
    expect(drift.map((d) => d.portfolioId).sort()).toEqual(portfolios.map((p) => p.id).sort());
    const today = kstDateString(now);
    const days = drift.map((d) => kstDaysBetween(d.driftSince, today)).sort((a, b) => a - b);
    expect(days).toEqual([7, 14, 28]);
  });

  it("drifting has changed notification settings and the notified days", async () => {
    const { portfolios } = await appState("drifting");
    const { settings, saved } = await readNotificationSettingsOf(db, userOf("drifting").userId);
    expect(saved).toBe(true);
    expect(settings).toMatchObject({ driftRepeat: "weekly" });
    expect(settings.mutedPortfolioIds).toEqual([portfolios[2]?.id]);
    const states = await db
      .select()
      .from(schema.driftNotificationState)
      .where(eq(schema.driftNotificationState.userId, userOf("drifting").userId));
    expect(states.map((r) => r.portfolioId).sort()).toEqual(portfolios.map((p) => p.id).sort());
    const today = kstDateString(now);
    const days = states
      .map((r) => kstDaysBetween(r.driftSince as string, today))
      .sort((a, b) => a - b);
    expect(days).toEqual([7, 14, 28]);
  });

  it("drift-relative has one proportional pot outside its limit and one inside", async () => {
    const { portfolios, investments } = await appState("drift-relative");
    expect(portfolios.map((p) => [p.driftMode, p.driftThresholdPercent])).toEqual([
      ["relative", 15],
      ["relative", 25],
    ]);
    const prices = await latestPrices();
    const states = investments.map(
      (a) => linkedPortfolioStatus(a.id, portfolios, investments, prices)?.state
    );
    expect(states).toEqual(["needs-rebalancing", "ok"]);
  });

  it("rain has linked accounts below principal, raining at full strength", async () => {
    const { investments } = await appState("rain");
    const prices = await latestPrices();
    const rates = investments.map(
      (a) => ((liveAccountValue(a, prices) - a.principal) / a.principal) * 100
    );
    expect(rates.map((r) => Math.round(r)).sort((a, b) => a - b)).toEqual([-25, -10]);
    expect(accountLossRain(Math.min(...rates))).toBe(1);
  });

  it("plant-conditions shows every wilt and rain case, one pot each", async () => {
    const { portfolios, investments } = await appState("plant-conditions");
    const prices = await latestPrices();
    // 시듦은 포트폴리오 기록의 이탈 줄로 계산한 이탈일 — 앱이 받는 것과 같다 (`only=drift`).
    const drift = new Map(
      (await queryDriftSince(db, userOf("plant-conditions").userId)).map((d) => [
        d.portfolioId,
        new Date(`${d.driftSince}T00:00:00+09:00`).toISOString(),
      ])
    );
    const conditions = portfolios.map((p) => {
      const plant = portfolioPlantView(
        p,
        investments,
        prices,
        now.toISOString(),
        drift.get(p.id) ?? null
      );
      return [p.name, plantConditionLabel(plant)];
    });
    expect(Object.fromEntries(conditions)).toEqual({
      맑음: null,
      "시들기 시작 (이탈 7일)": "시들기 시작했어요",
      "시들해요 (이탈 14일)": "시들해요",
      "많이 시듦 (이탈 28일)": "많이 시들었어요",
      "비 (단계보다 -10%)": "비가 와요",
      "많은 비 (단계보다 -30%)": "비가 많이 와요",
      "비 (계좌 -8%)": "비가 와요",
      "많은 비 (계좌 -30%)": "비가 많이 와요",
      "시듦 + 비 (이탈 14일·계좌 -30%)": "시들해요 · 비가 많이 와요",
    });
  });

  it("rebalancing has one filled, one ordered and one pending task", async () => {
    const { sessions } = await appState("rebalancing");
    const inProgress = sessions.filter((s) => s.status === "in_progress");
    expect(inProgress).toHaveLength(1);
    // 할 일은 순서 키 없이 팔기 → 사기, 금액 큰 순으로 온다 — 상태만 본다.
    expect(inProgress[0]?.tasks.map(rebalancingTaskStatus).sort()).toEqual([
      "filled",
      "ordered",
      "pending",
    ]);
  });

  it("rebalancing keeps three ended records — completed, applied once, and one stopped", async () => {
    const { sessions } = await appState("rebalancing");
    const ended = sessions.filter((s) => s.status !== "in_progress");
    expect(ended.map((s) => s.status).sort()).toEqual(["completed", "completed", "stopped"]);
    expect(ended.filter((s) => s.accounts[0]?.applied)).toHaveLength(1);
    // 반영한 기록은 시작 스냅샷 + 체결로 결과를 다시 계산한다.
    const applied = ended.find((s) => s.accounts[0]?.applied);
    expect(applied && sessionResult(applied)?.holdings).toHaveLength(3);
  });

  it("dev keeps the old dev-user scenario and its value history", async () => {
    const { investments, portfolios } = await appState("dev");
    // 계좌는 순서 키 없이 이름 순(한글 → 영문)으로 온다.
    expect(investments.map((a) => a.accountName)).toEqual([
      "연금저축 계좌",
      "일반 투자 계좌",
      "일반 투자 계좌 2",
      "IRP 계좌",
      "ISA 계좌",
    ]);
    expect(portfolios.map((p) => p.name)).toEqual(["안정형", "성장형", "배당형"]);
    const [{ n }] = (await db.execute(
      sql`select count(*)::int as n from seedbook.account_value_record where "userId" = ${userOf("dev").userId}`
    )) as unknown as [{ n: number }];
    expect(n).toBeGreaterThan(0);
    const [{ recorded }] = (await db.execute(
      sql`select count(distinct "portfolioId")::int as recorded from seedbook.portfolio_value_record where "userId" = ${userOf("dev").userId}`
    )) as unknown as [{ recorded: number }];
    // 계좌가 연결된 안정형·성장형만 (배당형은 연결 계좌가 없어 0원 — 남기지 않는다).
    expect(recorded).toBe(2);
  });
});

describe("seed plan", () => {
  const tables = Object.values(schema).filter((v) => is(v, PgTable)) as PgTable[];

  it.each(
    Object.entries(SEED_PLAN)
      .filter(([, entry]) => entry.by === "scenarios")
      .map(([name]) => name)
  )("scenarios write rows to %s", async (name) => {
    const table = tables.find((t) => getTableName(t) === name) as PgTable;
    const columns = getTableColumns(table) as Record<string, unknown>;
    const owner = (name === "user" ? columns.id : columns.userId) as never;
    expect(owner, `${name} has no userId column`).toBeDefined();
    const ids = [...users.values()].map((u) => u.userId);
    const rows = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(table)
      .where(inArray(owner, ids));
    expect(rows[0]?.n).toBeGreaterThan(0);
  });
});

describe("reset", () => {
  it("recreates the user with a new id and the same session token", async () => {
    const before = userOf("seed-planted");
    const after = await resetScenario(db, "seed-planted", now);
    users.set("seed-planted", after);
    expect(after.userId).not.toBe(before.userId);
    expect(after.sessionToken).toBe(before.sessionToken);
    expect(await findScenarioUserId(db, "seed-planted")).toBe(after.userId);
    const old = await db.query.user.findFirst({ where: (t, { eq }) => eq(t.id, before.userId) });
    expect(old).toBeUndefined();
  });
});
