import { m } from "@seedbook/domain/copy";
import type { RebalancingSession } from "../types/types";
import {
  isRebalancingCompleted,
  rebalancingProgress,
  rebalancingTaskStatus,
  sessionAccount,
} from "./rebalancing-session";

export interface InProgressBanner {
  /** 한 건이면 그 리밸런싱, 여러 건이면 null (목록으로 보낸다) */
  sessionId: string | null;
  /** 모두 체결해 "완료하기" 만 남음. 여러 건이면 전부 그럴 때만. */
  readyToComplete: boolean;
  title: string;
  description: string;
}

/**
 * 홈의 "진행 중인 리밸런싱 이어가기" 배너 내용. 진행 중인 것이 없으면 null.
 * `accountNames` 는 지금 계좌 이름 (계좌 id → 이름). 지워진 계좌는 시작할 때의 이름을 쓴다.
 */
export function inProgressBanner(
  sessions: RebalancingSession[],
  accountNames: ReadonlyMap<string, string>
): InProgressBanner | null {
  const active = sessions.filter((s) => !isRebalancingCompleted(s));
  const [first] = active;
  if (!first) return null;

  const nameOf = (s: RebalancingSession) => {
    const account = sessionAccount(s);
    return (
      (account && (accountNames.get(account.accountId) || account.accountName)) ||
      m.home_rebalancing_unnamed_account()
    );
  };
  const readyCount = active.filter(isReadyToComplete).length;
  const readyToComplete = readyCount === active.length;

  if (active.length === 1) {
    return {
      sessionId: first.id,
      readyToComplete,
      title: readyToComplete ? m.home_rebalancing_ready_title() : m.home_rebalancing_resume_title(),
      description: progressText(nameOf(first), first, readyToComplete),
    };
  }

  const names = active.map(nameOf).join(", ");
  const someReady = readyCount > 0 && !readyToComplete;
  return {
    sessionId: null,
    readyToComplete,
    title: readyToComplete
      ? m.home_rebalancing_many_ready_title({ count: active.length })
      : m.home_rebalancing_many_resume_title({ count: active.length }),
    description: someReady
      ? m.home_rebalancing_many_some_ready({ names, count: readyCount })
      : names,
  };
}

function isReadyToComplete(session: RebalancingSession): boolean {
  const { done, total } = rebalancingProgress(session);
  return total > 0 && done === total;
}

/** 계좌 이름 + 매매 진행 ("계좌 · 매매 3건 중 1건 체결, 1건 주문 중"). */
function progressText(account: string, session: RebalancingSession, ready: boolean): string {
  const { done, total } = rebalancingProgress(session);
  if (ready) return m.home_rebalancing_all_filled({ account, total });
  const ordered = session.tasks.filter((t) => rebalancingTaskStatus(t) === "ordered").length;
  return ordered > 0
    ? m.home_rebalancing_progress_ordered({ account, total, done, ordered })
    : m.home_rebalancing_progress({ account, total, done });
}
