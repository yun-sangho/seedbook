import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { rebalancingAccountIdFor, rebalancingTaskIdFor } from "@seedbook/domain/upgrade";
import { describe, expect, it } from "vitest";
import { type BackupSections, reassignIds } from "./reassign-ids";

/** store 모양 구역 (예전 dev 시드 픽스처 — 계좌·포트폴리오·연결이 섞여 있다). */
const data = JSON.parse(
  readFileSync(resolve(__dirname, "backup-sections.fixture.json"), "utf8")
) as BackupSections;
const portfolios = data.portfolios ?? [];

describe("reassignIds", () => {
  /** 계좌·보유 종목·예수금·포트폴리오·비중 id — 모두 서버 테이블의 기본 키다. */
  const rowIds = (d: Partial<BackupSections>) => [
    ...(d.investments ?? []).flatMap((i) => [
      i.id,
      ...i.holdings.map((h) => h.id),
      ...i.cashItems.map((c) => c.id),
    ]),
    ...(d.portfolios ?? []).flatMap((p) => [p.id, ...p.allocations.map((a) => a.id)]),
    ...(d.rebalancingSessions ?? []).map((s) => s.id),
  ];

  it("shares no row id with the fixture", async () => {
    const result = (await reassignIds(data, "user-a")).data;

    const fixtureIds = new Set(rowIds(data));
    expect(rowIds(result).filter((id) => fixtureIds.has(id))).toEqual([]);
  });

  it("shares no row id between two users", async () => {
    const a = rowIds((await reassignIds(data, "user-a")).data);
    const b = rowIds((await reassignIds(data, "user-b")).data);

    expect(a.filter((id) => b.includes(id))).toEqual([]);
  });

  it("gives the same user the same ids every time, so loading again does not duplicate", async () => {
    const first = (await reassignIds(data, "user-a")).data;
    const second = (await reassignIds(data, "user-a")).data;

    expect(second).toEqual(first);
  });

  it("gives every row its own valid UUID", async () => {
    const ids = rowIds((await reassignIds(data, "user-a")).data);

    expect(new Set(ids).size).toBe(rowIds(data).length);
    for (const id of ids) {
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it("keeps portfolios linked to the same accounts", async () => {
    const result = (await reassignIds(data, "user-a")).data;

    const links = (d: Partial<BackupSections>) =>
      (d.portfolios ?? []).map((p) =>
        p.accountIds.map((id) => d.investments?.find((i) => i.id === id)?.accountName)
      );
    expect(links(result)).toEqual(links(data));
  });

  it("keeps rebalancing sessions pointing at their account, portfolio and allocations", async () => {
    const portfolio = portfolios[0]!;
    const accountId = portfolio.accountIds[0]!;
    const allocationId = portfolio.allocations[0]!.id;
    const sessionId = "5eed0f00-0000-4000-8000-000000000001";
    const ORDER_ID = "0195a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b";
    const session = {
      id: sessionId,
      portfolioId: portfolio.id,
      accounts: [{ accountId, accountName: "", startCash: 0, tradableAmount: 0, applied: false }],
      tasks: [
        {
          id: rebalancingTaskIdFor(rebalancingAccountIdFor(sessionId, accountId), allocationId),
          accountId,
          allocationId,
          orders: [{ id: ORDER_ID }],
        },
      ],
      holds: [],
    } as unknown as RebalancingSession;

    const result = (await reassignIds({ ...data, rebalancingSessions: [session] }, "user-a")).data;

    const newPortfolio = result.portfolios![0]!;
    const newSession = result.rebalancingSessions![0]!;
    expect(newSession.id).not.toBe(session.id);
    expect(newSession.accounts[0]!.accountId).toBe(newPortfolio.accountIds[0]);
    expect(newSession.portfolioId).toBe(newPortfolio.id);
    expect(newSession.tasks[0]).toMatchObject({
      accountId: newPortfolio.accountIds[0],
      allocationId: newPortfolio.allocations[0]!.id,
      // 할 일 id 는 새 리밸런싱 · 계좌 · 비중 id 로 다시 정한다.
      id: rebalancingTaskIdFor(
        rebalancingAccountIdFor(newSession.id, newPortfolio.accountIds[0]!),
        newPortfolio.allocations[0]!.id
      ),
    });
    // 주문 id 는 기기가 만든 uuid 라 다른 행처럼 사용자별 id 로 바꾼다.
    expect(newSession.tasks[0]!.orders[0]!.id).not.toBe(ORDER_ID);
  });

  it("leaves sections that are not in the file out", async () => {
    expect((await reassignIds({ investments: [] }, "user-a")).data).toEqual({ investments: [] });
  });

  it("does not change the data it was given", async () => {
    const before = structuredClone(data);

    await reassignIds(data, "user-a");

    expect(data).toEqual(before);
  });
});
