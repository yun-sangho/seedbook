import { useEffect, useMemo, useState } from "react";
import { setLeaveGuard } from "@mobile/app/_stack/stack-control";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import {
  type NewAllocation,
  usePortfolioStore,
} from "@mobile/features/portfolio/stores/portfolio-store";
import { MAX_TOTAL_PERCENT } from "@mobile/features/portfolio/types/constants";
import type { PortfolioAllocation } from "@mobile/features/portfolio/types/types";
import { saveAllocations } from "@mobile/features/portfolio/utils/link-account";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow, useStepFlow } from "@stackflow/react";
import {
  AllocationPickStep,
  AllocationWeightsStep,
  allocationTotal,
  stockKey,
  withStartingWeights,
} from "./allocation-steps";

/*
 * 포트폴리오 상세 종목 탭의 "종목 추가" (`/portfolios/:id/stocks`, 종목 → 비중 두 단계) 와 "비중 수정"
 * (`/portfolios/:id/weights`, 비중 한 단계). 포트폴리오 만들기의 종목·비중 단계를 그대로 쓰고, 고친 것은
 * 화면이 쥐고 있다가 "저장" 에서 한 번에 반영한다 (`saveAllocations` — 새 종목은 연결 계좌에 0주로) — 중간에 나가면 남지 않는다.
 */

export type AllocationsEditStep = "stocks" | "weights";

const toDraft = (allocations: PortfolioAllocation[]): NewAllocation[] =>
  allocations.map(({ market, ticker, name, targetPercent }) => ({
    market,
    ticker,
    name,
    targetPercent,
  }));

const sameAllocations = (a: NewAllocation[], b: NewAllocation[]) =>
  a.length === b.length &&
  a.every(
    (x, i) =>
      x.market === b[i]?.market &&
      x.ticker === b[i]?.ticker &&
      x.targetPercent === b[i]?.targetPercent
  );

/**
 * 종목 추가·비중 수정 폼. `steps` 는 이 화면이 거치는 단계 (종목 추가 = 종목·비중, 비중 수정 = 비중),
 * 단계와 고친 값은 화면이 쥔다. 비중 단계에서 합계가 100% 를 넘으면 저장할 수 없고, 모자라면 한 번 묻는다.
 */
export function AllocationsEditForm({
  portfolioId,
  lockedKeys,
  steps,
  step,
  onStepChange,
  allocations,
  onAllocationsChange,
  onSave,
}: {
  portfolioId: string;
  /** 뺄 수 없는 종목 — 연결된 계좌가 있으면 이미 담긴 종목은 빼지 못한다 (계좌와 종목이 늘 맞게). */
  lockedKeys: ReadonlySet<string>;
  steps: readonly AllocationsEditStep[];
  step: AllocationsEditStep;
  onStepChange: (step: AllocationsEditStep) => void;
  allocations: NewAllocation[];
  onAllocationsChange: (allocations: NewAllocation[]) => void;
  onSave: () => void;
}) {
  useCopyVersion();
  const [confirmingUnder, setConfirmingUnder] = useState(false);
  const nextStep = steps[steps.indexOf(step) + 1];
  // 종목이 없는 포트폴리오는 두지 않는다.
  const stocksMissing = allocations.length === 0;
  const total = allocationTotal(allocations);
  const overLimit = step === "weights" && total > MAX_TOTAL_PERCENT;

  const next = () => {
    if (nextStep === "weights") {
      onAllocationsChange(withStartingWeights(allocations));
      onStepChange(nextStep);
      return;
    }
    if (step === "weights" && total < MAX_TOTAL_PERCENT) {
      setConfirmingUnder(true);
      return;
    }
    onSave();
  };

  return (
    <div className="pb-x6">
      {step === "stocks" && (
        <AllocationPickStep
          allocations={allocations}
          onAllocationsChange={onAllocationsChange}
          entryAccountId={null}
          portfolioId={portfolioId}
          lockedKeys={lockedKeys}
        />
      )}
      {step === "weights" && (
        <AllocationWeightsStep
          allocations={allocations}
          onAllocationsChange={onAllocationsChange}
        />
      )}
      <BottomAction>
        <ActionButton
          size="large"
          className="w-full"
          onClick={next}
          disabled={overLimit || stocksMissing}
        >
          {nextStep ? m.common_next() : m.common_save()}
        </ActionButton>
      </BottomAction>
      <ConfirmDialog
        open={confirmingUnder}
        onOpenChange={setConfirmingUnder}
        title={m.portfolios_new_under_title({ total: total.toFixed(1) })}
        description={m.portfolios_weights_under_save_description({
          remaining: (MAX_TOTAL_PERCENT - total).toFixed(1),
        })}
        confirmLabel={m.portfolios_weights_under_save_confirm()}
        confirmVariant="neutralSolid"
        onConfirm={onSave}
      />
    </div>
  );
}

/** 화면 — 단계(stackflow step)·나가기 확인·저장. */
function AllocationsEditScreen({
  id,
  activityName,
  steps,
}: {
  id: string;
  activityName: "PortfolioStocksEdit" | "PortfolioWeightsEdit";
  steps: readonly AllocationsEditStep[];
}) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  const { pop } = useFlow();
  const { steps: stackSteps, isActive } = useActivity();
  const { pushStep, popStep } = useStepFlow(activityName);
  const initial = useMemo(() => toDraft(portfolio?.allocations ?? []), [portfolio?.allocations]);
  const hasLinkedAccounts = (portfolio?.accountIds.length ?? 0) > 0;
  const lockedKeys = useMemo(
    () => new Set(hasLinkedAccounts ? initial.map(stockKey) : []),
    [hasLinkedAccounts, initial]
  );
  const [draft, setDraft] = useState<NewAllocation[] | null>(null);
  const allocations = draft ?? initial;
  const step = steps[Math.min(stackSteps.length, steps.length) - 1] ?? steps[0] ?? "weights";
  const [leaving, setLeaving] = useState(false);
  const changed = draft !== null && !sameAllocations(draft, initial);

  // 고친 것이 있으면 닫지 않고 묻는다 (앱 바·시스템 뒤로가기, 첫 단계에서).
  useEffect(() => {
    if (!isActive) return;
    return setLeaveGuard(() => {
      if (!changed) return false;
      setLeaving(true);
      return true;
    });
  }, [isActive, changed]);

  if (!portfolio) return null;
  return (
    <>
      <AllocationsEditForm
        portfolioId={id}
        lockedKeys={lockedKeys}
        steps={steps}
        step={step}
        onStepChange={(next) => {
          if (steps.indexOf(next) > steps.indexOf(step)) pushStep({ id });
          else popStep();
        }}
        allocations={allocations}
        onAllocationsChange={setDraft}
        onSave={() => {
          saveAllocations(id, allocations);
          pop();
        }}
      />
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={m.portfolios_weights_leave_title()}
        description={m.portfolios_weights_leave_description()}
        confirmLabel={m.portfolios_weights_leave_confirm()}
        onConfirm={() => pop()}
      />
    </>
  );
}

const STOCKS_EDIT_STEPS = ["stocks", "weights"] as const;
const WEIGHTS_EDIT_STEPS = ["weights"] as const;

/** 종목 추가 (`/portfolios/:id/stocks`): 종목 고르기 → 비중 → 저장. */
export function PortfolioStocksEditMobile({ id }: { id: string }) {
  return (
    <AllocationsEditScreen id={id} activityName="PortfolioStocksEdit" steps={STOCKS_EDIT_STEPS} />
  );
}

/** 비중 수정 (`/portfolios/:id/weights`): 비중 → 저장. */
export function PortfolioWeightsEditMobile({ id }: { id: string }) {
  return (
    <AllocationsEditScreen id={id} activityName="PortfolioWeightsEdit" steps={WEIGHTS_EDIT_STEPS} />
  );
}
