import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { RebalanceMark } from "@mobile/features/garden/components/rebalance-mark";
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

/** 이름 옆 `!` 배지 크기 — 정원 목록 배지와 같다. */
const MARK_SIZE = 16;

/**
 * 투자 홈의 계좌 행. 탭하면 계좌 상세로 이동한다 (연결된 포트폴리오·리밸런싱은 계좌 상세의 포트폴리오 탭에서
 * 이어 간다). 평소에는 이름과 금액만 — 기준을 벗어나면 이름 옆 `!`, 리밸런싱 중이면 이름 아래 그 한 줄.
 */
export function AccountSummaryCard({ item, linkedPortfolio }: AccountSummaryCardProps) {
  useCopyVersion();
  const inProgress = useRebalancingStore(
    (s) => findInProgressForAccount(s.sessions, item.id) !== undefined
  );
  const profit = item.value - item.principal;
  const returnRate = calculateReturnRate(item.value, item.principal);
  const { push } = useFlow();
  // 리밸런싱이 진행 중이면 이름 아래 그 한 줄이 먼저, 아니면 기준을 벗어났을 때 이름 옆 `!` (계좌 상세와 같은 판정).
  const needsRebalance = !inProgress && linkedPortfolio?.state === "needs-rebalancing";

  return (
    <List>
      <ListButtonItem
        onClick={() => push("AccountDetail", { id: item.id })}
        // SEED 행 내용은 글자 너비만큼 늘어난다(레시피가 왼쪽 정렬) — 긴 이름이 금액·화살표를 화면 밖으로 밀지 않게
        // 내용을 남는 폭으로 줄이고 제목을 그 폭에 맞춘다 (홈 정원 목록과 같은 방식, 레시피 CSS 보다 앞서게 inline style).
        className="min-w-0"
        style={{ alignItems: "stretch" }}
        title={
          // 긴 이름은 남는 폭에서 말줄임 — 배지·금액은 밀려나지 않는다.
          <span data-name className="flex min-w-0 items-center gap-x1">
            <span className="t5-bold min-w-0 truncate">
              {item.accountName || m.accounts_list_unnamed()}
            </span>
            {needsRebalance && <RebalanceMark size={MARK_SIZE} />}
          </span>
        }
        detail={
          inProgress && linkedPortfolio ? (
            <span className="t3-regular text-fg-positive block truncate">
              {m.accounts_list_row_in_progress()}
            </span>
          ) : undefined
        }
        suffix={
          <>
            <span data-amount className="block shrink-0 text-right">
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
