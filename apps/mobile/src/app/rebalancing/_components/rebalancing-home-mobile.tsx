"use client";

import { Fragment, useMemo } from "react";
import { IconChevronRightLine, IconPlusLine } from "@karrotmarket/react-monochrome-icon";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { describePriceAsOf } from "@mobile/features/investments/utils/price-as-of";
import { RebalancingProgressBar } from "@mobile/features/rebalancing/components/rebalancing-progress-bar";
import {
  type RebalancingHomeTab,
  useRebalancingHomeTab,
} from "@mobile/features/rebalancing/stores/rebalancing-home-tab-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { formatRebalancingDate } from "@mobile/features/rebalancing/utils/format-rebalancing-date";
import { summarizeRebalancingPriceAsOf } from "@mobile/features/rebalancing/utils/rebalancing-price-as-of";
import {
  isRebalancingCompleted,
  isRebalancingStopped,
  rebalancingProgress,
  sessionAccount,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import {
  ChipTabsContent,
  ChipTabsList,
  ChipTabsRoot,
  ChipTabsTrigger,
} from "@mobile/seed-design/ui/chip-tabs";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { Divider, Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/** 지워진 계좌의 점 색 — 계좌 색 데이터가 없을 때. */
const FALLBACK_DOT_COLOR = "var(--seed-color-palette-gray-500)";

/**
 * 하단 탭 "리밸런싱": 진행 중인 리밸런싱(할 일 목록)과 완료 기록을 탭으로 나눠 보여준다.
 * "새 리밸런싱" 으로 들어가면 계좌를 골라 권장 매매를 계산하고 시작할 수 있다.
 */
export function RebalancingHomeMobile() {
  useCopyVersion();
  const sessions = useRebalancingStore((s) => s.sessions);
  const { push } = useFlow();
  const tab = useRebalancingHomeTab((s) => s.tab);
  const setTab = useRebalancingHomeTab((s) => s.setTab);

  const { inProgress, completed } = useMemo(() => {
    const active: RebalancingSession[] = [];
    const done: RebalancingSession[] = [];
    for (const s of sessions) (isRebalancingCompleted(s) ? done : active).push(s);
    // 기록은 최근에 끝난 것부터.
    done.sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
    return { inProgress: active, completed: done };
  }, [sessions]);

  const startNew = () => push("RebalancingNew", {});

  if (sessions.length === 0) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.rebalancing_home_empty_title()}
          description={m.rebalancing_home_empty_description()}
          primaryActionProps={{ children: m.rebalancing_home_new(), onClick: startNew }}
        />
      </div>
    );
  }

  return (
    <div className="pb-x4">
      <ChipTabsRoot
        value={tab}
        onValueChange={(value) => setTab(value as RebalancingHomeTab)}
        variant="neutralSolid"
        size="medium"
        className="pt-x4"
      >
        <ChipTabsList>
          <ChipTabsTrigger value="in-progress">
            {m.rebalancing_home_tab_in_progress({ count: inProgress.length })}
          </ChipTabsTrigger>
          <ChipTabsTrigger value="completed">
            {m.rebalancing_home_tab_completed({ count: completed.length })}
          </ChipTabsTrigger>
        </ChipTabsList>
        <ChipTabsContent value="in-progress">
          <SessionList
            sessions={inProgress}
            emptyText={m.rebalancing_home_in_progress_empty()}
            onOpen={(id) => push("RebalancingSession", { id })}
          />
        </ChipTabsContent>
        <ChipTabsContent value="completed">
          <SessionList
            sessions={completed}
            emptyText={m.rebalancing_home_completed_empty()}
            onOpen={(id) => push("RebalancingSession", { id })}
          />
        </ChipTabsContent>
      </ChipTabsRoot>
      <Divider />
      <div className="flex justify-center pt-x4">
        <ActionButton variant="neutralWeak" size="medium" onClick={startNew}>
          <Icon svg={<IconPlusLine />} />
          {m.rebalancing_home_new()}
        </ActionButton>
      </div>
    </div>
  );
}

function SessionList({
  sessions,
  emptyText,
  onOpen,
}: {
  sessions: RebalancingSession[];
  emptyText: string;
  onOpen: (id: string) => void;
}) {
  if (sessions.length === 0) {
    return <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">{emptyText}</p>;
  }
  return (
    <List className="pt-x2">
      {sessions.map((session, index) => (
        <Fragment key={session.id}>
          {index > 0 && <ListDivider inset />}
          <SessionRow session={session} onClick={() => onOpen(session.id)} />
        </Fragment>
      ))}
    </List>
  );
}

function SessionRow({ session, onClick }: { session: RebalancingSession; onClick: () => void }) {
  // 계좌가 남아 있으면 현재 이름·색을, 지워졌으면 시작할 때의 이름을 쓴다.
  const entry = sessionAccount(session);
  const account = useInvestmentStore((s) =>
    s.investments.find((inv) => inv.id === entry?.accountId)
  );
  const { done, total } = rebalancingProgress(session);
  const completed = isRebalancingCompleted(session);
  const stopped = isRebalancingStopped(session);
  const sellCount = session.tasks.filter((t) => t.action === "sell").length;
  const readyToComplete = !completed && total > 0 && done === total;
  const buyCount = total - sellCount;

  return (
    <ListButtonItem
      onClick={onClick}
      // 진행 막대가 행 너비를 채우도록 제목·설명을 늘린다 (SEED 목록 본문은 내용 너비로 줄어든다).
      className="[&>*]:self-stretch"
      prefix={
        <span
          className="size-x3 block rounded-full"
          style={{ backgroundColor: account?.color ?? FALLBACK_DOT_COLOR }}
          aria-hidden
        />
      }
      title={
        <span className="flex items-center gap-x2">
          <span className="t5-bold min-w-0 truncate">
            {account?.accountName || entry?.accountName || m.rebalancing_home_unnamed_account()}
          </span>
          {readyToComplete && (
            <Badge tone="brand" variant="solid" className="shrink-0">
              {m.rebalancing_home_badge_ready()}
            </Badge>
          )}
          {completed && (
            <Badge tone={stopped ? "warning" : "positive"} variant="weak" className="shrink-0">
              {stopped ? m.rebalancing_home_badge_stopped() : m.rebalancing_home_badge_completed()}
            </Badge>
          )}
        </span>
      }
      detail={
        <span className="block min-w-0">
          <span className="t3-regular text-fg-neutral-subtle block truncate tabular-nums">
            {session.portfolioName} ·{" "}
            {completed
              ? m.rebalancing_home_completed_summary({
                  date: formatRebalancingDate(session.completedAt ?? ""),
                  status: stopped ? "stopped" : "completed",
                  sells: sellCount,
                  buys: buyCount,
                })
              : inProgressBasisLabel(session)}
          </span>
          {!completed && <RebalancingProgressBar done={done} total={total} />}
          {readyToComplete && (
            <span className="t3-medium text-fg-brand mt-x1 block">
              {m.rebalancing_home_ready_hint()}
            </span>
          )}
        </span>
      }
      suffix={<Icon svg={<IconChevronRightLine />} size="x5" color="fg.neutralSubtle" />}
    />
  );
}

/**
 * 진행 중 카드의 기준 표시 — 시작한 날보다 권장 수량을 계산한 가격의 기준 시각이 중요하다
 * ("11월 6일 (금) 종가 기준"). 가격 시각을 저장하기 전에 시작한 리밸런싱은 시작한 날.
 */
function inProgressBasisLabel(session: RebalancingSession): string {
  const priceAsOf = summarizeRebalancingPriceAsOf(session.tasks);
  if (!priceAsOf)
    return m.rebalancing_home_started_on({ date: formatRebalancingDate(session.startedAt) });

  return describePriceAsOf(priceAsOf, new Date()).title;
}
