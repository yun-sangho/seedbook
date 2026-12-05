import { uuidv5 } from "../uuid-v5";
import {
  compareRecords,
  type PortfolioRecordKind,
  type PortfolioValueRecord,
  recordDate,
} from "./value-record";

/**
 * 포트폴리오가 기준을 벗어난 날 — 포트폴리오 기록의 이탈 줄에서 계산한다 (따로 저장하지 않는다).
 *
 * - **줄을 쓰는 쪽은 하나**: local 은 기기(앱을 켜 둔 동안의 판정), cloud 는 서버 장 마감 작업(그날 종가). 식물 시듦·
 *   비중 이탈 알림·기록 탭이 모두 이 기록을 읽는다.
 * - **상태가 바뀔 때만 쓴다** (`nextDriftLine`): 이탈이 아닌데 이탈이면 “기준 벗어남”, 이탈인데 기준 안(종가로 확인)이거나
 *   판정할 계좌가 없으면 “기준 안으로”. 이미 이탈 중이면 판정이 몇 번 와도 쓰지 않는다. 장중 시세로 잠깐 기준 안에
 *   들어온 것은 회복으로 보지 않는다.
 * - **기준 변경이 끊는다**: 기준(목표 비중·벗어남 기준)을 바꾸면 이탈이 끝난 것으로 본다. 바뀐 기준으로도 벗어나 있으면
 *   다음 판정이 새 “기준 벗어남” 을 쓴다.
 * - 이탈일 = 마지막 “기준 안으로”·“기준 변경” 뒤의 **첫** “기준 벗어남” 의 KST 날짜 — 같은 줄이 겹쳐 있어도(두 기기의
 *   기록을 합친 경우 등) 늦어지지 않는다.
 */

export const DRIFT_LINE_KINDS = ["drift_started", "drift_ended"] as const;
export type DriftLineKind = (typeof DRIFT_LINE_KINDS)[number];

/** 이탈을 끊는 줄. */
const DRIFT_CUT_KINDS: ReadonlySet<PortfolioRecordKind> = new Set([
  "drift_ended",
  "criteria_changed",
]);

/** 이탈 계산에 쓰는 줄 종류 — 서버가 포트폴리오마다 읽는 줄. */
export const DRIFT_RECORD_KINDS: readonly PortfolioRecordKind[] = [
  "drift_started",
  "drift_ended",
  "criteria_changed",
];

/** 이 줄들(한 포트폴리오)로 계산한 이탈일 (KST `YYYY-MM-DD`). 이탈이 아니면 null. 순서는 상관없다. */
export function driftSinceFromRecords(
  lines: readonly Pick<PortfolioValueRecord, "id" | "occurredAt" | "detail">[]
): string | null {
  let since: (typeof lines)[number] | null = null;
  for (const line of [...lines].sort(compareRecords)) {
    const kind = line.detail.kind;
    if (DRIFT_CUT_KINDS.has(kind)) since = null;
    else if (kind === "drift_started" && since === null) since = line;
  }
  return since === null ? null : recordDate(since);
}

/** 포트폴리오마다 이탈일 (이탈인 포트폴리오만). */
export function driftSinceByPortfolio(
  lines: readonly Pick<PortfolioValueRecord, "id" | "portfolioId" | "occurredAt" | "detail">[]
): Map<string, string> {
  const byPortfolio = new Map<string, (typeof lines)[number][]>();
  for (const line of lines) {
    byPortfolio.set(line.portfolioId, [...(byPortfolio.get(line.portfolioId) ?? []), line]);
  }
  const result = new Map<string, string>();
  for (const [portfolioId, portfolioLines] of byPortfolio) {
    const since = driftSinceFromRecords(portfolioLines);
    if (since !== null) result.set(portfolioId, since);
  }
  return result;
}

/** 한 번의 비중 판정. */
export interface DriftJudgement {
  /** 포트폴리오 판정 — 한 연결 계좌라도 벗어났으면 `needs-rebalancing`, 판정할 계좌가 없으면 `unknown`. */
  state: "needs-rebalancing" | "ok" | "unknown";
  /** 연결 계좌 종목의 시세가 다 왔는지. 아니면 아무것도 쓰지 않는다. */
  pricesComplete: boolean;
  /** 종가로 판정했는지 (장중 시세가 하나라도 섞이면 false). 회복은 종가로만 인정한다. */
  closing: boolean;
}

/**
 * 이번 판정으로 쓸 이탈 줄. `driftSince` 는 지금까지의 기록으로 계산한 이탈일(`driftSinceFromRecords`). 상태가 바뀔
 * 때만 줄을 주고, 그대로면 null.
 */
export function nextDriftLine(
  driftSince: string | null,
  judged: DriftJudgement
): DriftLineKind | null {
  if (!judged.pricesComplete) return null;
  if (driftSince === null) return judged.state === "needs-rebalancing" ? "drift_started" : null;
  if (judged.state === "unknown") return "drift_ended";
  return judged.state === "ok" && judged.closing ? "drift_ended" : null;
}

/** 서버 이탈 줄 id 의 uuidv5 namespace. 바꾸면 같은 날 다시 돈 작업이 줄을 하나 더 쓴다. */
const DRIFT_LINE_NAMESPACE = "3b7e9c1a-5d2f-5a8b-9c4e-7f1a2b3c4d5e";

/** 서버가 쓰는 이탈 줄 id — (포트폴리오, KST 날짜, 종류)마다 하나라 작업을 다시 돌려도 한 줄이다. */
export function driftLineId(portfolioId: string, date: string, kind: DriftLineKind): string {
  return uuidv5(DRIFT_LINE_NAMESPACE, `${portfolioId.toLowerCase()}|${date}|${kind}`);
}

/** 그날 장 마감 시각 (KST 15:30) — 옛 이탈 상태를 줄로 옮길 때의 시각. */
export function marketCloseTime(date: string): string {
  return new Date(`${date}T15:30:00+09:00`).toISOString();
}
