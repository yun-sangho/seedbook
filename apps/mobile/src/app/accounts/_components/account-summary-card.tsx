"use client";

import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { LinkedPortfolioChip } from "@mobile/components/mobile/linked-portfolio-chip";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import type { ValuedAccount } from "@mobile/features/investments/types/types";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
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
 * 투자 홈의 계좌 행. 탭하면 계좌 상세로 이동하고, 연결된 포트폴리오를 칩으로
 * 보여준다. 연결된 포트폴리오가 리밸런싱이 필요하면 왼쪽에 빨간 막대로 강조한다.
 */
export function AccountSummaryCard({ item, linkedPortfolio }: AccountSummaryCardProps) {
  useCopyVersion();
  const needsRebalancing = linkedPortfolio?.state === "needs-rebalancing";
  const profit = item.value - item.principal;
  const returnRate = calculateReturnRate(item.value, item.principal);
  const { push } = useFlow();

  return (
    <section className="relative">
      {needsRebalancing && (
        <span
          className="bg-bg-warning-solid absolute inset-y-[var(--seed-dimension-x3)] left-0 w-x1 rounded-r-full"
          aria-hidden
        />
      )}
      <List>
        <ListButtonItem
          onClick={() => push("AccountDetail", { id: item.id })}
          prefix={
            <span
              className="size-x3 block rounded-full"
              style={{ backgroundColor: item.color }}
              aria-hidden
            />
          }
          title={
            <span className="t5-bold block truncate">
              {item.accountName || m.accounts_list_unnamed()}
            </span>
          }
          detail={
            <span className="t3-regular text-fg-neutral-subtle">
              {accountKindLabel(item.country, item.accountKind)}
            </span>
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
      <LinkedPortfolioChip accountId={item.id} status={linkedPortfolio} showEmpty />
    </section>
  );
}
