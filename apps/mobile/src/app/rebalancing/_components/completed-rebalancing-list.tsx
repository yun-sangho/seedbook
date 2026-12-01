"use client";

import { Fragment } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { formatRebalancingDate } from "@mobile/features/rebalancing/utils/format-rebalancing-date";
import { groupCompletedByMonth } from "@mobile/features/rebalancing/utils/group-completed-by-month";
import {
  isRebalancingStopped,
  sessionAccount,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/**
 * 리밸런싱 홈 "완료 기록" 탭: 끝낸 리밸런싱을 달마다 묶어 최근 것부터 — 끝낸 날과 계좌만 보이고, 무엇을
 * 사고팔았는지는 눌러서 상세에서 본다. 계좌 색 점은 두지 않는다.
 */
export function CompletedRebalancingList({
  sessions,
  emptyText,
  onOpen,
}: {
  sessions: RebalancingSession[];
  emptyText: string;
  onOpen: (id: string) => void;
}) {
  useCopyVersion();
  if (sessions.length === 0) {
    return <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">{emptyText}</p>;
  }
  return (
    <div className="pt-x2">
      {groupCompletedByMonth(sessions).map((group) => (
        <section key={`${group.year}-${group.month}`}>
          <ListHeader as="h3">
            {m.rebalancing_home_completed_month({ year: group.year, month: group.month })}
          </ListHeader>
          <List>
            {group.sessions.map((session, index) => (
              <Fragment key={session.id}>
                {index > 0 && <ListDivider />}
                <CompletedRow session={session} onClick={() => onOpen(session.id)} />
              </Fragment>
            ))}
          </List>
        </section>
      ))}
    </div>
  );
}

function CompletedRow({ session, onClick }: { session: RebalancingSession; onClick: () => void }) {
  // 계좌가 남아 있으면 지금 이름을, 지워졌으면 시작할 때의 이름을 쓴다.
  const entry = sessionAccount(session);
  const accountName = useInvestmentStore(
    (s) => s.investments.find((inv) => inv.id === entry?.accountId)?.accountName
  );
  const account = accountName || entry?.accountName || m.rebalancing_home_unnamed_account();
  const stopped = isRebalancingStopped(session);

  return (
    <ListButtonItem
      onClick={onClick}
      title={
        <span className="flex items-center gap-x2">
          <span className="t5-bold shrink-0 tabular-nums">
            {formatRebalancingDate(session.completedAt ?? "")}
          </span>
          <Badge tone="neutral" variant="weak" className="min-w-0">
            <span className="truncate">{account}</span>
          </Badge>
          {stopped && (
            <Badge tone="warning" variant="weak" className="shrink-0">
              {m.rebalancing_home_badge_stopped()}
            </Badge>
          )}
        </span>
      }
      suffix={<Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />}
    />
  );
}
