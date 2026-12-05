import { useEffect, useRef, useState } from "react";
import { IconChevronDownSmallLine } from "@karrotmarket/react-monochrome-icon";
import {
  type SortOptionList,
  SortSheet,
  sortOptionLabel,
} from "@mobile/app/accounts/_components/investment-sheets";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { HeaderAction } from "@mobile/components/mobile/header-action";
import { PriceBanner } from "@mobile/components/mobile/price-as-of-banner";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import {
  focusRebalancingLiveCardTask,
  followRebalancingLiveCard,
} from "@mobile/features/rebalancing/components/rebalancing-live-card-runner";
import { RebalancingTaskList } from "@mobile/features/rebalancing/components/rebalancing-task-list";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingTask } from "@mobile/features/rebalancing/types/types";
import { holdingQuantityFor } from "@mobile/features/rebalancing/utils/holding-quantity";
import { summarizeRebalancingPriceAsOf } from "@mobile/features/rebalancing/utils/rebalancing-price-as-of";
import { sessionResult } from "@mobile/features/rebalancing/utils/rebalancing-result";
import {
  canCompleteRebalancing,
  cashDeltaOf,
  isRebalancingCompleted,
  isRebalancingStopped,
  rebalancingProgress,
  rebalancingTaskStatus,
  sessionAccount,
  sessionAccountId,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import { sortRebalancingTasks } from "@mobile/features/rebalancing/utils/sort-rebalancing-tasks";
import {
  type RebalancingCashOutlook,
  rebalancingCashOutlook,
} from "@mobile/features/rebalancing/utils/trade-cash-check";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { formatSignedWon, formatWithCommas, numberToKorean } from "@mobile/utils/number-format";
import { Divider, Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { RebalancingTaskSort } from "@seedbook/domain/sort-options";
import { useFlow } from "@stackflow/react";
import { CompleteRebalancingSheet } from "./complete-rebalancing-sheet";
import { RebalancingResultSection } from "./rebalancing-result-section";
import { RebalancingSteps } from "./rebalancing-steps";
import { SnapshotPriceBanner } from "./snapshot-price-banner";

/**
 * 리밸런싱 할 일 체크리스트. 권장 수량은 시작할 때의 가격으로 고정된 스냅샷이라 시세가
 * 바뀌어도 그대로다. 종목별 매도/매수를 하나씩 체크하고, 모두 마치면 하단에 고정된 "리밸런싱 완료하기"로
 * 완료 기록을 남긴다 (원하면 계좌에도 반영).
 */
export function RebalancingSessionMobile({ id }: { id: string }) {
  useCopyVersion();
  const session = useRebalancingStore((s) => s.sessions.find((x) => x.id === id));
  const removeRebalancing = useRebalancingStore((s) => s.removeRebalancing);
  const inProgress = session?.status === "in_progress";
  // 진행 중인 리밸런싱을 열면 그 리밸런싱을 앱 밖(잠금화면·다이내믹 아일랜드·진행 알림)에 띄운다 —
  // 증권사 앱으로 가서 주문하는 동안 남은 거래를 넘겨 본다.
  useEffect(() => {
    if (inProgress) followRebalancingLiveCard(id);
  }, [id, inProgress]);
  const { pop } = useFlow();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [completing, setCompleting] = useState(false);
  // 진행 중에는 매매를 하나씩 단계로 본다. "전체 보기" 로 팔기·사기 목록을 연다.
  const [view, setView] = useState<"steps" | "list">("steps");
  /** 고른 단계. null 이면 추천 단계를 따른다 (기록하면 다시 null 로 — 다음 추천 단계로 넘어간다).
   * 앱 밖 카드도 이 거래를 보인다. */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectStep = (taskId: string | null) => {
    setSelectedId(taskId);
    focusRebalancingLiveCardTask(id, taskId);
  };
  const topRef = useRef<HTMLDivElement>(null);
  const [sortOpen, setSortOpen] = useState(false);
  // 정렬은 개인 설정 — 계정에 저장되어 어느 기기에서든 이어진다.
  const sort = usePreferencesStore((s) => s.rebalancingTaskSort);
  const setSort = (next: RebalancingTaskSort) =>
    void savePreferences({ rebalancingTaskSort: next });
  const account = useInvestmentStore((s) =>
    s.investments.find((inv) => inv.id === (session ? sessionAccountId(session) : null))
  );
  // 목록에서 매매를 누르면 그 매매의 단계를 연다.
  const openTrade = (taskId: string) => {
    selectStep(taskId);
    setView("steps");
    topRef.current?.scrollIntoView();
  };

  if (!session) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.rebalancing_session_not_found_title()}
          description={m.common_not_found_description()}
          primaryActionProps={{
            children: m.rebalancing_session_not_found_action(),
            onClick: () => pop(),
          }}
        />
      </div>
    );
  }

  const completed = isRebalancingCompleted(session);
  // 진행 중일 때만 — 완료한 기록은 아래 결과에 반영 전 → 후 예수금이 나온다. 계좌가 지워졌으면 모른다.
  const cash = !completed && account ? rebalancingCashOutlook(account, session) : null;
  const priceAsOf = summarizeRebalancingPriceAsOf(session.tasks);
  // 평가액 = 지금 보유 수량 × 시작 시점 기준 가격 (가격이 고정된 체크리스트라 같은 기준을 쓴다).
  const holdingQuantity = (task: RebalancingTask) =>
    holdingQuantityFor(account?.holdings ?? [], task);
  // 목록은 상태로 나누지 않고 정렬 기준대로만 — 팔기·사기·끝남은 배지로 구분한다.
  const listTasks = sortRebalancingTasks(session.tasks, sort, holdingQuantity, {
    sellFirst: false,
  });
  // 팔 것과 살 것이 다 남았을 때만 판 금액 안내를 보인다.
  const open = session.tasks.filter((t) => rebalancingTaskStatus(t) !== "filled");
  const bothSteps =
    !completed && open.some((t) => t.action === "sell") && open.some((t) => t.action === "buy");
  const { done, total } = rebalancingProgress(session);
  const remaining = total - done;
  const canComplete = canCompleteRebalancing(session);
  const readyToComplete = canComplete && remaining === 0;
  // 다 끝냈으면 완료가 주된 다음 행동 — 하단 고정 줄 맨 위에 둔다.
  const completeButton = (
    <ActionButton size="large" className="w-full" onClick={() => setCompleting(true)}>
      {m.rebalancing_session_complete()}
    </ActionButton>
  );
  const stopped = isRebalancingStopped(session);
  // 계좌에 반영했으면 시작 스냅샷 + 체결로 결과를 다시 계산한다.
  // (종목 몇 개의 계산이라 따로 메모하지 않는다 — 위에서 이미 조건부로 돌아간다.)
  const result = sessionResult(session);

  return (
    // 단계 화면은 한 화면에 다 들어가야 해서 아래 여백을 두지 않는다 (내비게이션이 아래에 고정된다).
    <div ref={topRef} className={cn(!completed && view === "steps" ? "pb-0" : "pb-x4")}>
      {/* 진행 중에는 매매 하나씩 — 추천 단계부터 열고, 기록하면 다음 추천 단계로 넘어간다. */}
      {!completed && view === "steps" && (
        <RebalancingSteps
          session={session}
          // 목록과 같은 순서 (팔기 → 사기). 거래가 끝나도 자리는 그대로다.
          tasks={sortRebalancingTasks(session.tasks, sort, holdingQuantity)}
          available={cash?.now ?? null}
          selectedId={selectedId}
          onSelect={selectStep}
          footerTop={readyToComplete && completeButton}
          onShowList={() => {
            setView("list");
            topRef.current?.scrollIntoView();
          }}
        />
      )}
      {completed &&
        // 권장 수량을 계산한 시작 시점 시세의 기준 시각 — 지금 시세가 아니다.
        (priceAsOf ? (
          <SnapshotPriceBanner summary={priceAsOf} live={false} />
        ) : (
          <PriceBanner title={m.rebalancing_session_price_as_of_missing()} />
        ))}

      {completed && (
        <div className="px-x4 py-x4">
          {stopped ? (
            <Callout
              tone="neutral"
              description={m.rebalancing_session_stopped_notice({ count: remaining })}
            />
          ) : (
            <Callout tone="positive" description={m.rebalancing_session_completed_notice()} />
          )}
        </div>
      )}
      {/* 계좌에 반영하며 완료했으면 반영 후 구성을 보여준다. */}
      {completed && result && <RebalancingResultSection result={result} tasks={session.tasks} />}

      {(completed || view === "list") && (
        <>
          {/* 쓸 수 있는 돈은 목록에서 본다 — 단계 화면은 그 거래의 총 금액만. */}
          {cash && view === "list" && (
            <CashOutlook
              cash={cash}
              cashDelta={cashDeltaOf(sessionAccount(session))}
              hasRemaining={remaining > 0}
            />
          )}
          <Divider />

          <section className="py-x4">
            <div className="flex items-center px-x4">
              <h2 className="t5-bold flex-1">
                {completed
                  ? m.rebalancing_session_list_title_ended()
                  : m.rebalancing_session_list_title()}{" "}
                <span className="text-fg-neutral-subtle tabular-nums">
                  {m.rebalancing_session_list_count({ count: total })}
                </span>
              </h2>
              {/* 어떤 정렬이든 파는 종목이 사는 종목보다 먼저 나온다. */}
              <ActionButton
                variant="ghost"
                size="small"
                bleedX="asPadding"
                onClick={() => setSortOpen(true)}
              >
                {sortOptionLabel(taskSortOptions(), sort)}
                <Icon svg={<IconChevronDownSmallLine />} />
              </ActionButton>
            </div>
            {/* 팔 것과 살 것이 다 있을 때만 순서를 안내한다. */}
            {bothSteps && (
              <p className="t3-regular text-fg-neutral-subtle px-x4 pt-x1">
                {m.rebalancing_session_sell_first_hint()}
              </p>
            )}

            {/* 종목마다 팔기·사기·상태 배지로 구분한다. 어느 종목이든 눌러서 기록할 수 있다. */}
            <div className="pt-x2">
              <RebalancingTaskList
                tasks={listTasks}
                mode={completed ? "ended" : "progress"}
                onOpen={openTrade}
              />
            </div>
          </section>
        </>
      )}

      {/* 목록에서는 하단 고정 바로 단계 화면에 돌아간다. 다 끝냈으면 완료가 주 버튼이다. */}
      {!completed && view === "list" && (
        <BottomAction>
          {readyToComplete ? (
            completeButton
          ) : (
            <ActionButton
              variant="neutralSolid"
              size="large"
              className="w-full"
              onClick={() => {
                setView("steps");
                topRef.current?.scrollIntoView();
              }}
            >
              {m.rebalancing_session_record_one_by_one()}
            </ActionButton>
          )}
        </BottomAction>
      )}
      {canComplete && remaining > 0 && view === "list" && (
        <div className="px-x4 pt-x2">
          <ActionButton
            variant="neutralWeak"
            size="large"
            className="w-full"
            onClick={() => setCompleting(true)}
          >
            {m.rebalancing_session_stop_remaining({ count: remaining })}
          </ActionButton>
        </div>
      )}
      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title={m.rebalancing_session_sort_title()}
        options={taskSortOptions()}
        value={sort}
        onChange={setSort}
      />
      <CompleteRebalancingSheet
        session={session}
        open={completing}
        onOpenChange={setCompleting}
        // 완료 안내와 결과가 맨 위에 나온다.
        onCompleted={() => topRef.current?.scrollIntoView()}
      />

      <HeaderAction>
        <ActionButton
          variant="ghost"
          size="small"
          aria-label={m.rebalancing_session_delete_label()}
          onClick={() => setConfirmingDelete(true)}
        >
          {m.rebalancing_session_delete()}
        </ActionButton>
      </HeaderAction>
      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={m.rebalancing_session_delete_title()}
        description={
          completed
            ? m.rebalancing_session_delete_completed_description()
            : m.rebalancing_session_delete_in_progress_description()
        }
        onConfirm={() => {
          removeRebalancing(session.id);
          pop();
        }}
      />
    </div>
  );
}

function taskSortOptions(): SortOptionList<RebalancingTaskSort> {
  return [
    { value: "nameDesc", label: m.rebalancing_session_sort_name_desc() },
    { value: "nameAsc", label: m.rebalancing_session_sort_name_asc() },
    { value: "evalDesc", label: m.rebalancing_session_sort_eval_desc() },
    { value: "evalAsc", label: m.rebalancing_session_sort_eval_asc() },
  ];
}

/**
 * 매매하면서 가장 자주 보는 건 남은 예수금 — 다음 매수를 할 수 있는지가 여기서 갈린다.
 * 지금 예수금(완료한 매매 반영)을 크게, 남은 매매를 권장대로 다 하면 남을 예수금을 함께 보여준다.
 */
function CashOutlook({
  cash,
  cashDelta,
  hasRemaining,
}: {
  cash: RebalancingCashOutlook;
  cashDelta: number;
  hasRemaining: boolean;
}) {
  const expected = (
    <>
      {m.rebalancing_session_cash_expected_label()}{" "}
      <span className={cn("t3-bold", cash.expected < 0 ? "text-fg-critical" : "text-fg-neutral")}>
        {formatSignedWon(cash.expected)}
      </span>
    </>
  );
  const held =
    cash.heldForOrders > 0
      ? m.rebalancing_session_cash_held({
          amount: formatWithCommas(Math.round(cash.heldForOrders)),
        })
      : null;
  const delta =
    cashDelta !== 0
      ? cashDelta > 0
        ? m.rebalancing_session_cash_added({ amount: numberToKorean(Math.abs(cashDelta)) })
        : m.rebalancing_session_cash_kept({ amount: numberToKorean(Math.abs(cashDelta)) })
      : null;
  const notes = [held, delta].filter((note) => note !== null);
  return (
    <section className="px-x4 py-x4">
      <p className="t3-regular text-fg-neutral-muted">{m.rebalancing_session_cash_title()}</p>
      <p className={cn("t7-bold mt-x0_5 tabular-nums", cash.now < 0 && "text-fg-critical")}>
        {formatSignedWon(cash.now)}
      </p>
      <p className="t3-regular text-fg-neutral-subtle mt-x1 tabular-nums">
        {hasRemaining && expected}
        {hasRemaining && notes.length > 0 && " · "}
        {notes.join(" · ")}
      </p>
      {hasRemaining && cash.expected < 0 && (
        <p className="t3-regular text-fg-critical mt-x1">{m.rebalancing_session_cash_short()}</p>
      )}
    </section>
  );
}
