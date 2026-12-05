import { describe, expect, it } from "vitest";
import {
  type DriftJudgement,
  driftLineId,
  driftSinceByPortfolio,
  driftSinceFromRecords,
  marketCloseTime,
  nextDriftLine,
} from "./drift-since";
import type { PortfolioRecordKind, PortfolioValueRecord } from "./value-record";

const P1 = "22222222-2222-4222-8222-222222222222";
const P2 = "33333333-3333-4333-8333-333333333333";

let seq = 0;
/** `at` 은 KST 시각 (`2026-11-10T10:00`). */
function line(kind: PortfolioRecordKind, at: string, portfolioId = P1): PortfolioValueRecord {
  seq += 1;
  return {
    id: `0193a1b2-c3d4-7e5f-8a9b-${String(seq).padStart(12, "0")}`,
    portfolioId,
    occurredAt: new Date(`${at}:00+09:00`).toISOString(),
    totalValue: 1_000_000,
    detail: { kind, portfolioName: "노후" } as PortfolioValueRecord["detail"],
  };
}

describe("driftSinceFromRecords", () => {
  it("is null without drift lines", () => {
    expect(driftSinceFromRecords([])).toBeNull();
    expect(driftSinceFromRecords([line("auto", "2026-11-10T23:59")])).toBeNull();
  });

  it("is the KST date of the drift start", () => {
    expect(driftSinceFromRecords([line("drift_started", "2026-11-10T00:30")])).toBe("2026-11-10");
  });

  it("is null after the portfolio came back within its limit", () => {
    const lines = [
      line("drift_started", "2026-11-10T10:00"),
      line("drift_ended", "2026-11-19T16:30"),
    ];
    expect(driftSinceFromRecords(lines)).toBeNull();
  });

  it("is null after the criteria changed — a new drift starts with a new line", () => {
    const lines = [
      line("drift_started", "2026-11-10T10:00"),
      line("criteria_changed", "2026-11-14T09:00"),
    ];
    expect(driftSinceFromRecords(lines)).toBeNull();
    expect(driftSinceFromRecords([...lines, line("drift_started", "2026-11-14T09:01")])).toBe(
      "2026-11-14"
    );
  });

  it("uses the first start when the same drift was written twice", () => {
    const lines = [
      line("drift_started", "2026-11-10T10:00"),
      line("drift_started", "2026-11-12T10:00"),
    ];
    expect(driftSinceFromRecords(lines)).toBe("2026-11-10");
  });

  it("orders lines by time, not by array position", () => {
    const ended = line("drift_ended", "2026-11-19T16:30");
    const started = line("drift_started", "2026-11-20T16:30");
    expect(driftSinceFromRecords([started, ended])).toBe("2026-11-20");
  });

  it("orders lines written at the same time by id", () => {
    const criteria = line("criteria_changed", "2026-11-14T09:00");
    const started = line("drift_started", "2026-11-14T09:00");
    expect(driftSinceFromRecords([started, criteria])).toBe("2026-11-14");
  });
});

describe("driftSinceByPortfolio", () => {
  it("keeps only drifting portfolios", () => {
    const result = driftSinceByPortfolio([
      line("drift_started", "2026-11-10T10:00", P1),
      line("drift_started", "2026-11-11T10:00", P2),
      line("drift_ended", "2026-11-12T16:30", P2),
    ]);
    expect([...result]).toEqual([[P1, "2026-11-10"]]);
  });
});

describe("nextDriftLine", () => {
  const judged = (state: DriftJudgement["state"], extra: Partial<DriftJudgement> = {}) => ({
    state,
    pricesComplete: true,
    closing: false,
    ...extra,
  });

  it("starts a drift when the portfolio leaves its limit", () => {
    expect(nextDriftLine(null, judged("needs-rebalancing"))).toBe("drift_started");
  });

  it("writes nothing while already drifting, however often it is judged", () => {
    expect(nextDriftLine("2026-11-10", judged("needs-rebalancing"))).toBeNull();
    expect(nextDriftLine("2026-11-10", judged("needs-rebalancing", { closing: true }))).toBeNull();
  });

  it("does not end a drift on an intraday price", () => {
    expect(nextDriftLine("2026-11-10", judged("ok"))).toBeNull();
  });

  it("ends a drift when the closing price is within the limit", () => {
    expect(nextDriftLine("2026-11-10", judged("ok", { closing: true }))).toBe("drift_ended");
  });

  it("ends a drift when nothing can be judged any more (no linked accounts)", () => {
    expect(nextDriftLine("2026-11-10", judged("unknown"))).toBe("drift_ended");
  });

  it("writes nothing when within the limit and not drifting", () => {
    expect(nextDriftLine(null, judged("ok", { closing: true }))).toBeNull();
    expect(nextDriftLine(null, judged("unknown"))).toBeNull();
  });

  it("writes nothing until every price has come", () => {
    expect(nextDriftLine(null, judged("needs-rebalancing", { pricesComplete: false }))).toBeNull();
    expect(nextDriftLine("2026-11-10", judged("unknown", { pricesComplete: false }))).toBeNull();
  });
});

describe("driftLineId", () => {
  it("is the same for the same portfolio, day and kind", () => {
    expect(driftLineId(P1, "2026-11-10", "drift_started")).toBe(
      driftLineId(P1.toUpperCase(), "2026-11-10", "drift_started")
    );
    expect(driftLineId(P1, "2026-11-10", "drift_started")).not.toBe(
      driftLineId(P1, "2026-11-10", "drift_ended")
    );
  });
});

describe("marketCloseTime", () => {
  it("is 15:30 KST", () => {
    expect(marketCloseTime("2026-11-10")).toBe("2026-11-10T06:30:00.000Z");
  });
});
