import type { InvestmentItem } from "@mobile/features/investments/types/types";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { goalIdOf } from "@mobile/features/portfolio/utils/goal-progress";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { rebalancingAccountIdFor, rebalancingTaskIdFor } from "@seedbook/domain/upgrade";

/** 백업 레코드를 store 모양으로 묶은 것 (`recordsToSections`). */
export type BackupSections = {
  investments: InvestmentItem[];
  portfolios: PortfolioItem[];
  rebalancingSessions: RebalancingSession[];
};

// 바꾸면 같은 백업을 다시 가져올 때 전과 다른 id 가 나와 중복된다.
const ID_NAMESPACE = "seedbook-demo-data";

export type ReassignedIds = {
  data: Partial<BackupSections>;
  /** 바뀐 id (원래 → 새 id). */
  newIds: ReadonlyMap<string, string>;
};

/**
 * 파일에 담긴 행의 id 를 사용자별 id 로 바꾸고, 그 행을 가리키는 참조도 함께 바꾼다. 다른 사용자가
 * 이미 올린 id 를 그대로 쓰면 클라우드 저장이 거부된다. 파일에 없는 행을 가리키는 참조는 그대로 둔다.
 *
 * 무작위가 아니라 사용자와 원래 id 로 정한다 — 같은 사용자가 다시 불러오면 같은 id 가 나와,
 * 이미 클라우드에 있는 데이터와 합쳐도 (`mergeEnvelopes`) 중복되지 않는다.
 */
export async function reassignIds(
  source: Partial<BackupSections>,
  userId: string
): Promise<ReassignedIds> {
  const { investments, portfolios, rebalancingSessions } = source;
  // 예전 백업에는 하위 목록이 없을 수 있다.
  const oldIds = new Set(
    [
      ...(investments ?? []).flatMap((i) => [i, ...(i.holdings ?? []), ...(i.cashItems ?? [])]),
      ...(portfolios ?? []).flatMap((p) => [
        p,
        ...(p.allocations ?? []),
        ...(p.goals ?? []).flatMap((g) => g.wishes ?? []),
      ]),
      ...(rebalancingSessions ?? []).flatMap((s) => [
        s,
        ...(s.tasks ?? []).flatMap((t) => t.orders ?? []),
      ]),
    ].map((row) => row.id)
  );
  // 할 일의 비중(allocation) id 는 시작한 뒤 포트폴리오에서 빠진 종목이면 파일의 포트폴리오에 없어
  // 여기에 없고, 그대로 둔다 (기록일 뿐 참조가 아니다).
  const newIds = new Map(
    await Promise.all(
      [...oldIds].map(async (id) => [id, await deriveUuid(`${userId}:${id}`)] as const)
    )
  );
  const idOf = (id: string) => newIds.get(id) ?? id;
  const withNewId = <T extends { id: string }>(item: T): T => ({ ...item, id: idOf(item.id) });
  const reassignRow = <T extends { id: string; accountId: string; allocationId: string }>(
    sessionId: string,
    oldSessionId: string,
    row: T
  ): T => {
    const accountId = idOf(row.accountId);
    const allocationId = idOf(row.allocationId);
    const unchanged =
      sessionId === oldSessionId &&
      accountId === row.accountId &&
      allocationId === row.allocationId;
    return {
      ...row,
      id: unchanged
        ? row.id
        : rebalancingTaskIdFor(rebalancingAccountIdFor(sessionId, accountId), allocationId),
      accountId,
      allocationId,
    };
  };

  const data: Partial<BackupSections> = {};
  if (investments) {
    data.investments = investments.map((i) => ({
      ...withNewId(i),
      ...(i.holdings && { holdings: i.holdings.map(withNewId) }),
      ...(i.cashItems && { cashItems: i.cashItems.map(withNewId) }),
    }));
  }
  if (portfolios) {
    data.portfolios = portfolios.map((p) => ({
      ...withNewId(p),
      ...(p.accountIds && { accountIds: p.accountIds.map(idOf) }),
      ...(p.allocations && { allocations: p.allocations.map(withNewId) }),
      // 목표 id 는 포트폴리오 id·순번으로 정해진다 (결정적 키) — 새 포트폴리오 id 로 다시 만든다.
      ...(p.goals && {
        goals: p.goals.map((g) => ({
          ...g,
          id: goalIdOf(idOf(p.id), g.seq),
          ...(g.wishes && { wishes: g.wishes.map(withNewId) }),
        })),
      }),
    }));
  }
  if (rebalancingSessions) {
    data.rebalancingSessions = rebalancingSessions.map((s) => {
      const sessionId = idOf(s.id);
      return {
        ...s,
        id: sessionId,
        portfolioId: idOf(s.portfolioId),
        ...(s.accounts && {
          accounts: s.accounts.map((a) => ({ ...a, accountId: idOf(a.accountId) })),
        }),
        // 할 일·유지 종목 id 는 리밸런싱 id · 계좌 id · 비중 id 로 정해진다 (결정적 키) — 셋 중 하나라도
        // 바뀌면 새 id 로 다시 만든다. 주문 id 는 기기가 만든 uuid 라 다른 행처럼 바꾼다.
        ...(s.tasks && {
          tasks: s.tasks.map((t) => ({
            ...reassignRow(sessionId, s.id, t),
            ...(t.orders && { orders: t.orders.map(withNewId) }),
          })),
        }),
        ...(s.holds && { holds: s.holds.map((h) => reassignRow(sessionId, s.id, h)) }),
      };
    });
  }
  return { data, newIds };
}

/** SHA-256 으로 만든 UUID (RFC 9562 version 8). */
async function deriveUuid(name: string): Promise<string> {
  const input = new TextEncoder().encode(`${ID_NAMESPACE}:${name}`);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", input)).slice(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x80;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
