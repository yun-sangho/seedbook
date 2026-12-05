import { randomUUID } from "node:crypto";
import { type Database, lockChangeSeqs, saveValueRecords, schema } from "@seedbook/database";
import { RECORDS } from "@seedbook/domain";
import { ANONYMOUS_USER_NAME } from "@seedbook/domain/anonymous-identity";
import { kstDateString } from "@seedbook/domain/kst";
import { consentDocuments } from "@seedbook/domain/legal/catalog";
import { parseNotificationSettings } from "@seedbook/domain/notifications";
import { seedAvatarKey } from "@seedbook/domain/seed-identity/seed-avatar";
import {
  parseAccountValueRecords,
  parsePortfolioValueRecords,
  parseTotalValueRecords,
} from "@seedbook/domain/v1/value-record";
import { recordConsents } from "@server/consents/consents";
import { loadLegalVersions } from "@server/legal/legal-versions";
import { chooseStorageMode } from "@server/preferences/storage-mode";
import { writeNotificationSettings } from "@server/push/notification-settings";
import { applyOp } from "@server/sync/v2/record-repo";
import { and, desc, eq, inArray, TransactionRollbackError } from "drizzle-orm";
import {
  completeRecords,
  type ScenarioRecord,
  ScenarioRecords,
  type ScenarioStock,
} from "./builder";
import { type DevScenario, findScenario, type ScenarioServerState } from "./scenarios";

/**
 * 시나리오를 DB 에 쓴다. 앱이 쓰는 길을 그대로 탄다:
 *
 * - 레코드: push 와 같은 `applyOp` (정의 검증·기본값·`reserveChangeSeqs` 번호) — pull 이 그대로 받아 간다.
 * - 약관 동의: `recordConsents` (지금 공개된 버전), 저장 방식: `chooseStorageMode`, 알림 설정:
 *   `writeNotificationSettings`.
 *
 * 시나리오 사용자는 시나리오마다 고정 로그인 수단(계정 연결 `dev-scenario`/시나리오 이름 — 실제 로그인이
 * (provider, 식별 번호) 로 사용자를 찾는 것과 같다)·세션 토큰을 쓴다. **되돌리기(reset)는 사용자를 지우고(모든 행이
 * cascade 로 지워진다) 새 id 로 다시 만든다** — 세션 토큰이 같아 로그인한 브라우저는 그대로 새 계정으로 열리고,
 * 기기 저장소는 계정 id 로 나뉘어 있어 지난 상태(첫 가입 흐름의 진행, local 모드 데이터, 동기화 커서)가 남지
 * 않는다.
 *
 * 운영 DB 에서 돌지 않게 호출하는 쪽(`scripts/dev-scenarios.ts`, `/api/auth/dev-login`)이 `guard.ts` 로 막는다.
 */

/** 시나리오 사용자의 로그인 수단(계정 연결)의 provider. 앱 화면은 모르는 provider 를 보이지 않는다. */
export const DEV_SCENARIO_PROVIDER = "dev-scenario";

/**
 * 시나리오 사용자의 고정 값. `accountRowId` 는 계정 연결 행의 id 로, 같은 시나리오 사용자를 둘 만들지 않게
 * 막는다 (기본 키). `dev` 는 예전 dev 사용자(`dev-user-v1`)의 세션을 그대로 쓴다.
 */
export interface ScenarioIdentity {
  accountRowId: string;
  accountId: string;
  sessionId: string;
  sessionToken: string;
}

export function scenarioIdentity(name: string): ScenarioIdentity {
  const account = { accountRowId: `${DEV_SCENARIO_PROVIDER}-${name}`, accountId: name };
  if (name === "dev") {
    return { ...account, sessionId: "dev-session-v1", sessionToken: "dev-session-token-v1" };
  }
  return {
    ...account,
    sessionId: `dev-session-${name}`,
    sessionToken: `dev-session-token-${name}`,
  };
}

/** 세션은 로그아웃하면 지워지고 빠른 로그인이 다시 만든다. 만료는 멀리 둔다. */
const SESSION_EXPIRES_AT = new Date("2100-01-01T00:00:00Z");

export interface ScenarioUser {
  name: string;
  userId: string;
  sessionToken: string;
  /** 기기에만 두는 상태 — 빠른 로그인이 앱에 넘겨 그 기기에 쓴다 (`deviceStateOf`). 이미 있던 사용자면 비어 있다. */
  device: ScenarioDeviceState;
}

/** 동기화하지 않는 기기 상태. `driftSince` = 포트폴리오 id → 비중 이탈을 처음 본 시각 (식물 시듦, ISO). */
export interface ScenarioDeviceState {
  driftSince: Record<string, string>;
}

/**
 * 서버 이탈 상태(KST 날짜)를 기기의 이탈 시작 시각(그날 KST 0시)으로 — 앱이 이탈을 처음 볼 때 적는 값
 * (`kstStartOfDay`)과 같은 모양이라, 기기에 쓰면 그날부터 이탈한 것처럼 시든다.
 */
export function deviceStateOf(server: ScenarioServerState): ScenarioDeviceState {
  const driftSince: Record<string, string> = {};
  for (const state of server.driftStates ?? []) {
    if (state.driftSince === null) continue;
    driftSince[state.portfolioId] = new Date(`${state.driftSince}T00:00:00+09:00`).toISOString();
  }
  return { driftSince };
}

function requireScenario(name: string): DevScenario {
  const scenario = findScenario(name);
  if (!scenario) throw new Error(`[dev-scenarios] 모르는 시나리오: ${name}`);
  return scenario;
}

/** 시나리오가 쓰는 종목과 마지막 종가. 없는 종목이 있으면 던진다 (`pnpm db:seed` 로 종목 시드를 먼저). */
async function loadStocks(db: Database, tickers: string[]): Promise<Map<string, ScenarioStock>> {
  const stocks = new Map<string, ScenarioStock>();
  if (tickers.length === 0) return stocks;
  const s = schema.stock;
  const p = schema.stockPrice;
  const rows = await db
    .select({
      market: s.market,
      ticker: s.ticker,
      name: s.name,
      close: p.close,
    })
    .from(s)
    .innerJoin(p, and(eq(p.stockMarket, s.market), eq(p.stockTicker, s.ticker)))
    .where(inArray(s.ticker, tickers))
    .orderBy(desc(p.date));
  for (const row of rows) {
    if (stocks.has(row.ticker)) continue;
    stocks.set(row.ticker, row);
  }
  const missing = tickers.filter((t) => !stocks.has(t));
  if (missing.length > 0) {
    throw new Error(
      `[dev-scenarios] 종목·종가가 없다: ${missing.join(", ")} — 종목 시드(pnpm db:seed)를 먼저 넣는다`
    );
  }
  return stocks;
}

export interface BuiltScenario {
  records: ScenarioRecord[];
  server: ScenarioServerState;
}

/** 시나리오가 쓰는 종목 코드 (종가 없이 한 번 훑는다). */
export function scenarioTickers(scenario: DevScenario, now = new Date()): string[] {
  const tickers = new Set<string>();
  scenario.build?.(
    new ScenarioRecords(scenario.name, {
      userId: "probe",
      now,
      stock(ticker) {
        tickers.add(ticker);
        return { market: "KOSPI", ticker, name: ticker, close: 1 };
      },
    })
  );
  return [...tickers];
}

/**
 * 시나리오의 레코드·서버 상태를 만든다 (DB 에 쓰지 않는다). 종목은 한 번 훑어 모은 뒤 DB 에서 읽는다.
 * 레코드는 정의로 검증하고 기본값을 채운다 (`completeRecords`).
 */
export async function buildScenario(
  db: Database,
  scenario: DevScenario,
  userId: string,
  now: Date
): Promise<BuiltScenario> {
  if (!scenario.build) return { records: [], server: {} };
  const stocks = await loadStocks(db, scenarioTickers(scenario, now));
  const records = new ScenarioRecords(scenario.name, {
    userId,
    now,
    stock: (ticker) => stocks.get(ticker) as ScenarioStock,
  });
  const server = scenario.build(records) ?? {};
  return { records: completeRecords(records.records), server };
}

/**
 * 서버에 쓰는 순서. 계좌가 `portfolioId` 로 포트폴리오를 가리키므로 포트폴리오를 먼저, 그 밖은 `RECORDS` 순서
 * (부모 → 하위). 같은 타입 안에서는 시나리오가 넣은 순서 (= 목록 순서).
 */
function writeOrder(records: ScenarioRecord[]): ScenarioRecord[] {
  const rank = (type: string) =>
    type === "portfolio"
      ? -2
      : type === "allocation"
        ? -1
        : RECORDS.findIndex((d) => d.type === type);
  return records
    .map((record, index) => ({ record, index }))
    .sort((a, b) => rank(a.record.type) - rank(b.record.type) || a.index - b.index)
    .map(({ record }) => record);
}

async function writeRecords(db: Database, userId: string, records: ScenarioRecord[]) {
  if (records.length === 0) return;
  await db.transaction(async (tx) => {
    await lockChangeSeqs(tx, userId);
    for (const record of writeOrder(records)) {
      const { result } = await applyOp(tx, userId, {
        op: "create",
        type: record.type,
        id: record.id,
        ...(record.parentId ? { parentId: record.parentId } : {}),
        fields: record.fields,
      });
      if (result.status !== "ok") {
        throw new Error(
          `[dev-scenarios] ${record.type} ${record.id} 를 쓰지 못했다: ${JSON.stringify(result)}`
        );
      }
    }
  });
}

async function writeServerState(
  db: Database,
  userId: string,
  server: ScenarioServerState,
  now: Date
) {
  if (server.notificationSettings) {
    // 앱이 보내는 설정과 같은 검사를 거친다.
    const settings = parseNotificationSettings(server.notificationSettings);
    if (!settings) throw new Error("[dev-scenarios] 알림 설정이 맞지 않는다");
    await writeNotificationSettings(db, userId, settings, now);
  }
  if (
    server.accountRecords?.length ||
    server.portfolioRecords?.length ||
    server.totalRecords?.length
  ) {
    // `/api/value-records` 와 같은 검사·저장.
    const accounts = parseAccountValueRecords(server.accountRecords ?? []) ?? [];
    const portfolios = parsePortfolioValueRecords(server.portfolioRecords ?? []) ?? [];
    const totals = parseTotalValueRecords(server.totalRecords ?? []) ?? [];
    if (
      accounts.length !== (server.accountRecords?.length ?? 0) ||
      portfolios.length !== (server.portfolioRecords?.length ?? 0) ||
      totals.length !== (server.totalRecords?.length ?? 0)
    ) {
      throw new Error("[dev-scenarios] 계좌·포트폴리오·총액 기록이 맞지 않는다");
    }
    await saveValueRecords(db, userId, { accounts, portfolios, totals });
  }
  if (server.driftStates?.length) {
    await db
      .insert(schema.driftNotificationState)
      .values(server.driftStates.map((state) => ({ ...state, userId, updatedAt: now })));
  }
}

/** 지금 공개된 약관·개인정보 버전에 동의한다 — 동의 화면이 보내는 것과 같다. */
async function agreeToCurrentTerms(db: Database, userId: string, now: Date) {
  const { versions } = await loadLegalVersions(db);
  const shown = Object.fromEntries(
    consentDocuments(versions, [], kstDateString(now)).map((d) => [d.document, d.version])
  );
  if (!(await recordConsents(db, userId, shown, versions, now))) {
    throw new Error("[dev-scenarios] 약관 동의를 기록하지 못했다");
  }
}

async function ensureSession(db: Database, userId: string, identity: ScenarioIdentity, now: Date) {
  await db
    .insert(schema.session)
    .values({
      id: identity.sessionId,
      userId,
      token: identity.sessionToken,
      expiresAt: SESSION_EXPIRES_AT,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.session.id,
      set: { userId, expiresAt: SESSION_EXPIRES_AT, updatedAt: now },
    });
}

async function createScenarioUser(
  db: Database,
  scenario: DevScenario,
  now: Date
): Promise<ScenarioUser | null> {
  const identity = scenarioIdentity(scenario.name);
  const userId = `dev-${scenario.name}-${randomUUID().slice(0, 8)}`;
  const created = await db
    .transaction(async (tx) => {
      await tx.insert(schema.user).values({
        id: userId,
        name: scenario.profile?.nickname ?? ANONYMOUS_USER_NAME,
        image: scenario.profile ? seedAvatarKey(scenario.profile.avatar) : null,
        createdAt: now,
        updatedAt: now,
      });
      const linked = await tx
        .insert(schema.account)
        .values({
          id: identity.accountRowId,
          providerId: DEV_SCENARIO_PROVIDER,
          accountId: identity.accountId,
          userId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()
        .returning({ id: schema.account.id });
      // 동시에 다른 요청이 만들었다 — 이 사용자는 만들지 않는다.
      if (linked.length === 0) tx.rollback();
      return true;
    })
    .catch((error: unknown) => {
      if (error instanceof TransactionRollbackError) return false;
      throw error;
    });
  if (!created) return null;

  let device: ScenarioDeviceState = { driftSince: {} };
  try {
    await ensureSession(db, userId, identity, now);
    if (scenario.consented) await agreeToCurrentTerms(db, userId, now);
    if (scenario.storage) await chooseStorageMode(db, userId, scenario.storage, now);
    const built = await buildScenario(db, scenario, userId, now);
    if (scenario.storage !== "local") await writeRecords(db, userId, built.records);
    await writeServerState(db, userId, built.server, now);
    device = deviceStateOf(built.server);
  } catch (error) {
    // 반쯤 만든 사용자를 남기지 않는다 — 다음 ensure 가 처음부터 다시 만든다.
    await db.delete(schema.user).where(eq(schema.user.id, userId));
    throw error;
  }
  return {
    name: scenario.name,
    userId,
    sessionToken: identity.sessionToken,
    device,
  };
}

/** 시나리오 사용자의 id (없으면 null). */
export async function findScenarioUserId(db: Database, name: string): Promise<string | null> {
  const row = await db.query.account.findFirst({
    where: (t, { eq }) => eq(t.id, scenarioIdentity(name).accountRowId),
    columns: { userId: true },
  });
  return row?.userId ?? null;
}

/**
 * 시나리오 사용자가 있으면 세션만 살리고, 없으면 만든다. 이미 있는 사용자의 데이터는 건드리지 않는다
 * (처음 상태로 되돌리려면 `resetScenario`).
 */
export async function ensureScenario(
  db: Database,
  name: string,
  now = new Date()
): Promise<ScenarioUser> {
  const scenario = requireScenario(name);
  const identity = scenarioIdentity(name);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const existing = await findScenarioUserId(db, name);
    if (existing) {
      await ensureSession(db, existing, identity, now);
      return {
        name,
        userId: existing,
        sessionToken: identity.sessionToken,
        device: { driftSince: {} },
      };
    }
    const created = await createScenarioUser(db, scenario, now);
    if (created) return created;
  }
  throw new Error(`[dev-scenarios] ${name} 사용자를 만들지 못했다`);
}

/** 시나리오를 처음 상태로 되돌린다: 사용자를 지우고 새 id 로 다시 만든다. */
export async function resetScenario(
  db: Database,
  name: string,
  now = new Date()
): Promise<ScenarioUser> {
  requireScenario(name);
  const existing = await findScenarioUserId(db, name);
  if (existing) await db.delete(schema.user).where(eq(schema.user.id, existing));
  return ensureScenario(db, name, now);
}
