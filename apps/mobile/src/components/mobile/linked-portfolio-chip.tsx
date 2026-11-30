"use client";

import { IconChevronRightSmallLine } from "@karrotmarket/react-monochrome-icon";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

const CHIP_TONE_CLASS = {
  progress: "bg-bg-positive-weak text-fg-positive active:bg-bg-positive-weak-pressed",
  alert: "bg-bg-warning-weak text-fg-warning active:bg-bg-warning-weak-pressed",
  neutral: "bg-bg-neutral-weak text-fg-neutral-muted active:bg-bg-neutral-weak-pressed",
} as const;

type ChipTone = keyof typeof CHIP_TONE_CLASS;

/** 진행 중이면 이격 여부보다 진행 상황이 우선이다. */
function chipTone(status: LinkedPortfolioStatus, inProgress: boolean): ChipTone {
  if (inProgress) return "progress";
  if (status.state === "needs-rebalancing") return "alert";
  return "neutral";
}

/**
 * 계좌 카드 안의 "연결된 포트폴리오" 칩. 탭하면 이 계좌의 리밸런싱 화면으로 이동한다.
 * - 진행 중인 리밸런싱이 있으면 "리밸런싱 진행 중" 으로 보여주고 그 할 일 목록으로 바로 간다.
 * - 리밸런싱이 필요하면 경고 톤, 아니면 중립 톤.
 * - 포트폴리오는 정원과 같은 2D 식물로 나타낸다.
 */
export function LinkedPortfolioChip({
  accountId,
  status,
  showEmpty = false,
}: {
  /** 칩을 누르면 이 계좌의 리밸런싱 상세로 이동한다. */
  accountId: string;
  status: LinkedPortfolioStatus | null;
  /** 연결된 포트폴리오가 없을 때도 "없음" 안내를 보여줄지. */
  showEmpty?: boolean;
}) {
  useCopyVersion();
  const { push } = useFlow();
  const inProgress = useRebalancingStore((s) => findInProgressForAccount(s.sessions, accountId));
  const portfolio = usePortfolioStore((s) =>
    s.portfolios.find((p) => p.id === status?.portfolioId)
  );

  if (!status) {
    return showEmpty ? (
      <p className="t3-regular text-fg-neutral-subtle px-x4 pb-x4">
        {m.common_linked_portfolio_none()}
      </p>
    ) : null;
  }

  const tone = chipTone(status, inProgress !== undefined);
  return (
    <div className="flex px-x4 pb-x4">
      <button
        type="button"
        onClick={() =>
          inProgress
            ? push("RebalancingSession", { id: inProgress.id })
            : push("RebalancingDetail", { id: accountId })
        }
        className={cn(
          "t3-medium inline-flex max-w-full items-center gap-x1 rounded-full py-x1 pr-[6px] pl-x1",
          CHIP_TONE_CLASS[tone]
        )}
      >
        <PortfolioPlantAvatar
          portfolio={portfolio ?? { id: status.portfolioId, goals: [] }}
          size={20}
        />
        <span className="truncate">{status.name}</span>
        {tone === "progress" && (
          <span className="shrink-0">{m.common_linked_portfolio_in_progress()}</span>
        )}
        {tone === "alert" && (
          <span className="shrink-0">{m.common_linked_portfolio_outside()}</span>
        )}
        {tone === "neutral" && status.state === "ok" && (
          <span className="text-fg-neutral-subtle shrink-0">
            {m.common_linked_portfolio_within()}
          </span>
        )}
        <Icon svg={<IconChevronRightSmallLine />} size="x3_5" />
      </button>
    </div>
  );
}
