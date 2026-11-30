"use client";

import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import type { ValuedAccount } from "@mobile/features/investments/types/types";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { calculateReturnRate, formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

interface AccountSummaryCardProps {
  item: ValuedAccount;
  /** 이 계좌가 연결된 포트폴리오 (없으면 null). */
  linkedPortfolio: LinkedPortfolioStatus | null;
}

/**
 * 연결된 포트폴리오의 상태 — 리밸런싱이 진행 중이면 그것이 먼저, 아니면 기준을 벗어났을 때만. 기준 안이면
 * 아무것도 덧붙이지 않는다.
 */
function linkedStatusSuffix(
  linkedPortfolio: LinkedPortfolioStatus,
  inProgress: boolean
): { text: string; className: string } | null {
  if (inProgress) {
    return { text: m.accounts_list_row_in_progress(), className: "text-fg-positive" };
  }
  if (linkedPortfolio.state === "needs-rebalancing") {
    return { text: m.accounts_list_row_outside(), className: "text-fg-warning" };
  }
  return null;
}

/**
 * 투자 홈의 계좌 행. 탭하면 계좌 상세로 이동한다 (연결된 포트폴리오·리밸런싱은 계좌 상세의 포트폴리오 탭에서
 * 이어 간다). 평소에는 이름과 금액만, 기준을 벗어났거나 리밸런싱 중일 때만 이름 아래 그 상태 한 줄.
 */
export function AccountSummaryCard({ item, linkedPortfolio }: AccountSummaryCardProps) {
  useCopyVersion();
  const inProgress = useRebalancingStore(
    (s) => findInProgressForAccount(s.sessions, item.id) !== undefined
  );
  const profit = item.value - item.principal;
  const returnRate = calculateReturnRate(item.value, item.principal);
  const { push } = useFlow();
  const suffix = linkedPortfolio ? linkedStatusSuffix(linkedPortfolio, inProgress) : null;

  return (
    <List>
      <ListButtonItem
        onClick={() => push("AccountDetail", { id: item.id })}
        title={
          <span className="t5-bold block truncate">
            {item.accountName || m.accounts_list_unnamed()}
          </span>
        }
        detail={
          suffix ? (
            <span className={`t3-regular block truncate ${suffix.className}`}>{suffix.text}</span>
          ) : undefined
        }
        suffix={
          <>
            <span className="block text-right">
              <span className="t5-bold text-fg-neutral block tabular-nums">
                {numberToKorean(item.value) || m.common_zero_won()}
              </span>
              <span className={`t3-medium block tabular-nums ${profitToneClass(profit)}`}>
                {formatProfitKorean(profit)} ({formatReturnRate(returnRate)})
              </span>
            </span>
            <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />
          </>
        }
      />
    </List>
  );
}
