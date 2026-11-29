"use client";

import { useRef, useState } from "react";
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
import { RebalancingTaskList } from "@mobile/features/rebalancing/components/rebalancing-task-list";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingTask } from "@mobile/features/rebalancing/types/types";
import { holdingQuantityFor } from "@mobile/features/rebalancing/utils/holding-quantity";
import { summarizeRebalancingPriceAsOf } from "@mobile/features/rebalancing/utils/rebalancing-price-as-of";
import {
  canCompleteRebalancing,
  isRebalancingCompleted,
  isRebalancingStopped,
  rebalancingProgress,
  rebalancingTaskStatus,
  sessionAccount,
  sessionAccountId,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import {
  type RebalancingTaskSort,
  sortRebalancingTasks,
} from "@mobile/features/rebalancing/utils/sort-rebalancing-tasks";
import {
  type RebalancingCashOutlook,
  rebalancingCashOutlook,
} from "@mobile/features/rebalancing/utils/trade-cash-check";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { formatSignedWon, formatWithCommas, numberToKorean } from "@mobile/utils/number-format";
import { Divider, Icon } from "@seed-design/react";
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
  const session = useRebalancingStore((s) => s.sessions.find((x) => x.id === id));
  const removeRebalancing = useRebalancingStore((s) => s.removeRebalancing);
  const { pop } = useFlow();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [completing, setCompleting] = useState(false);
  // 진행 중에는 매매를 하나씩 단계로 본다. "전체 보기" 로 팔기·사기 목록을 연다.
  const [view, setView] = useState<"steps" | "list">("steps");
  /** 고른 단계. null 이면 추천 단계를 따른다 (기록하면 다시 null 로 — 다음 추천 단계로 넘어간다). */
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
    setSelectedId(taskId);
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
          title="리밸런싱을 찾을 수 없어요"
          description="삭제되었거나 잘못된 링크일 수 있습니다."
          primaryActionProps={{ children: "리밸런싱 목록으로", onClick: () => pop() }}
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
      리밸런싱 완료하기
    </ActionButton>
  );
  const stopped = isRebalancingStopped(session);
  const result = sessionAccount(session)?.result ?? null;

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
          onSelect={setSelectedId}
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
          <PriceBanner title="가격 기준 시각이 기록되지 않았어요" />
        ))}

      {completed && (
        <div className="px-x4 py-x4">
          {stopped ? (
            <Callout
              tone="neutral"
              description={`매매 ${remaining}건을 하지 않고 종료했어요. 리밸런싱 기록에 남았습니다.`}
            />
          ) : (
            <Callout
              tone="positive"
              description="모든 매매를 마쳤어요. 리밸런싱 기록에 남았습니다."
            />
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
              cashDelta={sessionAccount(session)?.cashDelta ?? 0}
              hasRemaining={remaining > 0}
            />
          )}
          <Divider />

          <section className="py-x4">
            <div className="flex items-center px-x4">
              <h2 className="t5-bold flex-1">
                {completed ? "거래 내역" : "거래할 종목"}{" "}
                <span className="text-fg-neutral-subtle tabular-nums">{total}건</span>
              </h2>
              {/* 어떤 정렬이든 파는 종목이 사는 종목보다 먼저 나온다. */}
              <ActionButton
                variant="ghost"
                size="small"
                bleedX="asPadding"
                onClick={() => setSortOpen(true)}
              >
                {sortOptionLabel(TASK_SORT_OPTIONS, sort)}
                <Icon svg={<IconChevronDownSmallLine />} />
              </ActionButton>
            </div>
            {/* 팔 것과 살 것이 다 있을 때만 순서를 안내한다. */}
            {bothSteps && (
              <p className="t3-regular text-fg-neutral-subtle px-x4 pt-x1">
                판 금액은 쓸 수 있는 돈에 더해져요.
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
              하나씩 기록하기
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
            남은 {remaining}건은 하지 않고 끝내기
          </ActionButton>
        </div>
      )}
      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title="매매 정렬"
        options={TASK_SORT_OPTIONS}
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
          aria-label="리밸런싱 삭제"
          onClick={() => setConfirmingDelete(true)}
        >
          삭제
        </ActionButton>
      </HeaderAction>
      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title="이 리밸런싱을 삭제할까요?"
        description={
          completed
            ? "완료 기록에서 사라집니다. 계좌에 반영한 내용은 그대로예요."
            : "기록한 주문과 체결이 함께 사라지고, 계좌에는 반영되지 않아요."
        }
        onConfirm={() => {
          removeRebalancing(session.id);
          pop();
        }}
      />
    </div>
  );
}

const TASK_SORT_OPTIONS: SortOptionList<RebalancingTaskSort> = [
  { value: "nameDesc", label: "이름 내림차순" },
  { value: "nameAsc", label: "이름 오름차순" },
  { value: "evalDesc", label: "평가액 높은 순" },
  { value: "evalAsc", label: "평가액 낮은 순" },
];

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
      남은 거래를 다 하면{" "}
      <span className={cn("t3-bold", cash.expected < 0 ? "text-fg-critical" : "text-fg-neutral")}>
        {formatSignedWon(cash.expected)}
      </span>
    </>
  );
  const held =
    cash.heldForOrders > 0
      ? `사는 주문에 ${formatWithCommas(Math.round(cash.heldForOrders))}원 묶임`
      : null;
  const delta =
    cashDelta !== 0
      ? `${cashDelta > 0 ? "새로 넣은 돈" : "남겨 둔 돈"} ${numberToKorean(Math.abs(cashDelta))} ${cashDelta > 0 ? "포함" : "제외"}`
      : null;
  const notes = [held, delta].filter((note) => note !== null);
  return (
    <section className="px-x4 py-x4">
      <p className="t3-regular text-fg-neutral-muted">쓸 수 있는 돈</p>
      <p className={cn("t7-bold mt-x0_5 tabular-nums", cash.now < 0 && "text-fg-critical")}>
        {formatSignedWon(cash.now)}
      </p>
      <p className="t3-regular text-fg-neutral-subtle mt-x1 tabular-nums">
        {hasRemaining && expected}
        {hasRemaining && notes.length > 0 && " · "}
        {notes.join(" · ")}
      </p>
      {hasRemaining && cash.expected < 0 && (
        <p className="t3-regular text-fg-critical mt-x1">
          이대로면 돈이 모자라요. 사는 수량을 줄여서 기록하세요.
        </p>
      )}
    </section>
  );
}
