import { db } from "@seedbook/database";
import { parsePortfolioSnapshotPayloads } from "@seedbook/domain/v1/portfolio-snapshot-record";
import {
  listPortfolioSnapshots,
  MAX_PORTFOLIO_SNAPSHOTS_PER_REQUEST,
  savePortfolioSnapshots,
} from "@server/account-snapshots/portfolio-snapshot-transfer";
import { resolveUserId } from "@server/lib/auth-server";

/**
 * 포트폴리오 총액 일별 기록 (`/api/account-snapshots` 와 같은 모양).
 *
 * - `GET` — `{ snapshots }`: 이 사용자의 서버 기록 전부 (cloud 모드 "기록" 탭, cloud → local 때 기기 기록과 합친다).
 * - `POST { snapshots }` — 기기 기록을 넣는다 (local → cloud). 같은 포트폴리오·날짜는 덮어쓰고, 이 사용자의
 *   포트폴리오가 아닌 기록은 건너뛴다. `{ saved }`.
 */

function unauthorized(): Response {
  return Response.json({ error: "unauthorized" }, { status: 401 });
}

export async function GET(request: Request): Promise<Response> {
  const userId = await resolveUserId(request);
  if (!userId) return unauthorized();
  return Response.json({ snapshots: await listPortfolioSnapshots(db, userId) });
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
  const payloads = (body as { snapshots?: unknown } | null)?.snapshots;
  const snapshots = parsePortfolioSnapshotPayloads(payloads);
  if (snapshots === null || (payloads as unknown[]).length > MAX_PORTFOLIO_SNAPSHOTS_PER_REQUEST) {
    return Response.json({ error: "Invalid snapshots" }, { status: 400 });
  }
  return Response.json({ saved: await savePortfolioSnapshots(db, userId, snapshots) });
}
