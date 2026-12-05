import {
  db,
  listAccountValueRecords,
  listPortfolioValueRecords,
  listTotalValueRecords,
  saveValueRecords,
} from "@seedbook/database";
import {
  MAX_VALUE_RECORDS_PER_REQUEST,
  parseAccountValueRecords,
  parsePortfolioValueRecords,
  parseTotalValueRecords,
} from "@seedbook/domain/v1/value-record";
import { resolveUserId } from "@server/lib/auth-server";

/**
 * 계좌·포트폴리오·총액 기록 (`@seedbook/domain/v1/value-record`).
 *
 * - `GET` — `{ accounts, portfolios, totals }`: 이 사용자의 서버 기록 전부, 시간 순 (cloud 기록 탭·총 평가금액 화면,
 *   cloud → local 때 기기와 합친다). `totals` 는 나중에 더한 칸이다 — 옛 앱은 읽지 않는다. `?only=totals` 면 `{ totals }`
 *   만 (총 평가금액 화면 — 계좌·포트폴리오 기록은 읽지 않는다).
 * - `POST { accounts?, portfolios?, totals? }` — 기기 기록을 넣는다 (local → cloud). 같은 id(총액은 같은 날짜)는 한 줄이고
 *   받은 값으로 고친다 (기기 우선). 행동 목록 밖이거나 모양이 틀린 줄은 버린다. 각각 `MAX_VALUE_RECORDS_PER_REQUEST`
 *   줄까지. `{ saved }`.
 */

function unauthorized(): Response {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();
  if (new URL(request.url).searchParams.get("only") === "totals") {
    return Response.json({ totals: await listTotalValueRecords(db, userId) });
  }
  const [accounts, portfolios, totals] = await Promise.all([
    listAccountValueRecords(db, userId),
    listPortfolioValueRecords(db, userId),
    listTotalValueRecords(db, userId),
  ]);
  return Response.json({ accounts, portfolios, totals });
}

export async function POST(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return invalid();
  const {
    accounts: rawAccounts = [],
    portfolios: rawPortfolios = [],
    totals: rawTotals = [],
  } = body as { accounts?: unknown; portfolios?: unknown; totals?: unknown };
  const accounts = parseAccountValueRecords(rawAccounts);
  const portfolios = parsePortfolioValueRecords(rawPortfolios);
  const totals = parseTotalValueRecords(rawTotals);
  if (
    accounts === null ||
    portfolios === null ||
    totals === null ||
    (rawAccounts as unknown[]).length > MAX_VALUE_RECORDS_PER_REQUEST ||
    (rawPortfolios as unknown[]).length > MAX_VALUE_RECORDS_PER_REQUEST ||
    (rawTotals as unknown[]).length > MAX_VALUE_RECORDS_PER_REQUEST
  ) {
    return invalid();
  }
  return Response.json({
    saved: await saveValueRecords(db, userId, { accounts, portfolios, totals }),
  });
}

function invalid(): Response {
  return Response.json({ error: "Invalid records" }, { status: 400 });
}
