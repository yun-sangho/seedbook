import { useEffect, useMemo, useRef, useState } from "react";
import { setLeaveGuard } from "@mobile/app/_stack/stack-control";
import {
  AllocationPickStep,
  AllocationWeightsStep,
  allocationTotal,
  StepHeading,
  withStartingWeights,
} from "@mobile/app/portfolios/[id]/_components/allocation-steps";
import {
  DriftRuleFields,
  parseDriftDraft,
} from "@mobile/app/portfolios/[id]/_components/portfolio-edit-sheets";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { StepProgress, type StepProgressItem } from "@mobile/components/mobile/step-progress";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import {
  type NewAllocation,
  usePortfolioStore,
} from "@mobile/features/portfolio/stores/portfolio-store";
import {
  DEFAULT_DRIFT_MODE,
  DEFAULT_DRIFT_THRESHOLD_PERCENT,
  MAX_TOTAL_PERCENT,
} from "@mobile/features/portfolio/types/constants";
import type { DriftMode } from "@mobile/features/portfolio/types/types";
import { exampleTargetPercent } from "@mobile/features/portfolio/utils/drift-percent";
import { fillPortfolioStocks } from "@mobile/features/portfolio/utils/link-account";
import { stocksOutsidePortfolio } from "@mobile/features/portfolio/utils/link-eligibility";
import {
  accountPortfolioMap,
  otherLinkedPortfolio,
} from "@mobile/features/portfolio/utils/portfolio-links";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListCheckItem } from "@mobile/seed-design/ui/list";
import { Snackbar, useSnackbarAdapter } from "@mobile/seed-design/ui/snackbar";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow, useStepFlow } from "@stackflow/react";

/**
 * 포트폴리오 만들기 (`/portfolios/new`) — 한 단계에 하나만 묻는다: 이름 → 종목 고르기 → 비중 →
 * 리밸런싱 기준 → 연결 계좌(선택). 종목이 없는 포트폴리오는 만들지 않는다. 계좌가 하나도 없으면 계좌 단계를
 * 뺀다 (계좌는 만든 뒤 연결한다). 포트폴리오에 없는 종목을 가진 계좌는 연결할 수 없다.
 * 적은 값은 화면이 쥐고 있다가 마지막 "포트폴리오 만들기" 에서 한 번에 저장한다 — 중간에 나가면 아무것도
 * 남지 않는다. 만든 뒤에는 이 화면을 포트폴리오 상세로 바꾼다 (뒤로 가면 들어온 화면).
 */

/** 포트폴리오 만들기의 단계. */
export const PORTFOLIO_NEW_STEPS = ["name", "stocks", "weights", "drift", "accounts"] as const;
export type PortfolioNewStep = (typeof PORTFOLIO_NEW_STEPS)[number];

/** 이번에 거칠 단계 — 계좌가 하나도 없으면 계좌 단계를 뺀다. */
const useStepOrder = (): readonly PortfolioNewStep[] => {
  const hasAccounts = useInvestmentStore((s) => s.investments.length > 0);
  return hasAccounts ? PORTFOLIO_NEW_STEPS : PORTFOLIO_NEW_STEPS.filter((s) => s !== "accounts");
};

/** 만들기 전에 화면이 쥐는 값. */
export interface PortfolioDraft {
  name: string;
  allocations: NewAllocation[];
  accountIds: string[];
  /** 리밸런싱 기준 — 방식과 적는 중인 숫자 글자. */
  driftMode: DriftMode;
  driftThreshold: string;
}

/** 처음 상태 — 계좌 상세에서 들어오면 그 계좌를 골라 둔다. */
export function initialPortfolioDraft(accountId: string | null): PortfolioDraft {
  return {
    name: "",
    allocations: [],
    accountIds: accountId ? [accountId] : [],
    driftMode: DEFAULT_DRIFT_MODE,
    driftThreshold: String(DEFAULT_DRIFT_THRESHOLD_PERCENT),
  };
}

/** 처음 상태에서 무엇이든 바꿨는지 — 나갈 때 "그만둘까요?" 를 묻는다. */
export function isDraftChanged(draft: PortfolioDraft, initial: PortfolioDraft): boolean {
  if (draft.name.trim() !== "" || draft.allocations.length > 0) return true;
  if (draft.driftMode !== initial.driftMode || draft.driftThreshold !== initial.driftThreshold) {
    return true;
  }
  const picked = new Set(draft.accountIds);
  return (
    picked.size !== initial.accountIds.length || initial.accountIds.some((id) => !picked.has(id))
  );
}

/** 포트폴리오 만들기 화면 — 단계(stackflow step)·나가기 확인·만들기. */
export function PortfolioNewMobile({ accountId }: { accountId: string | null }) {
  useCopyVersion();
  const addPortfolio = usePortfolioStore((s) => s.addPortfolio);
  const { pop, replace } = useFlow();
  // 단계는 화면 안의 step 이다 — 앱 바·시스템 뒤로가기가 이전 단계로 가고, 적은 값은 그대로 남는다.
  const { steps, isActive, transitionState } = useActivity();
  const snackbar = useSnackbarAdapter();
  const { pushStep, popStep } = useStepFlow("PortfolioNew");
  const [initial] = useState(() => initialPortfolioDraft(accountId));
  const [draft, setDraft] = useState(initial);
  const stepOrder = useStepOrder();
  const step = stepOrder[Math.min(steps.length, stepOrder.length) - 1] ?? "name";
  const stepIndex = stepOrder.indexOf(step);
  const [leaving, setLeaving] = useState(false);
  const changed = isDraftChanged(draft, initial);

  // 첫 단계에서 뒤로 갈 때 적은 것이 있으면 닫지 않고 묻는다 (앱 바·시스템 뒤로가기).
  useEffect(() => {
    if (!isActive) return;
    return setLeaveGuard(() => {
      if (!changed) return false;
      setLeaving(true);
      return true;
    });
  }, [isActive, changed]);

  return (
    <>
      <PortfolioNewForm
        step={step}
        onStepChange={(next) => {
          const nextIndex = stepOrder.indexOf(next);
          if (nextIndex > stepIndex) {
            pushStep(accountId ? { account: accountId } : {});
            return;
          }
          for (let i = stepIndex; i > nextIndex; i--) popStep();
        }}
        draft={draft}
        onDraftChange={setDraft}
        entryAccountId={accountId}
        // 화면이 다 들어온 뒤에 이름 칸에 커서를 둔다 (들어오는 중에는 포커스가 잡히지 않는다).
        focusName={transitionState === "enter-done"}
        onCreate={() => {
          const id = addPortfolio(draft.name, {
            allocations: draft.allocations,
            accountIds: draft.accountIds,
            driftMode: draft.driftMode,
            driftThresholdPercent: parseDriftDraft(draft.driftThreshold),
          });
          // 연결한 계좌에 없는 포트폴리오 종목은 0주로 더한다 (계좌와 포트폴리오의 종목이 맞게).
          for (const accountId of draft.accountIds)
            fillPortfolioStocks(accountId, draft.allocations);
          replace("PortfolioDetail", { id });
          snackbar.create({
            render: () => <Snackbar variant="positive" message={m.portfolios_new_created()} />,
          });
        }}
      />
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={m.portfolios_new_leave_title()}
        description={m.portfolios_new_leave_description()}
        confirmLabel={m.portfolios_new_leave_confirm()}
        onConfirm={() => pop()}
      />
    </>
  );
}

/**
 * 포트폴리오 만들기 폼. 단계는 화면이 쥐고(`step`·`onStepChange`), 적은 값도 화면이 쥔다(`draft`) — 단계를
 * 오가도 남고, 화면이 나갈 때 바뀐 것을 본다. 위에 진행 칸(목표 정하기와 같은 모양), 아래에 다음·만들기.
 */
export function PortfolioNewForm({
  step,
  onStepChange,
  draft,
  onDraftChange,
  onCreate,
  entryAccountId = null,
  focusName = true,
}: {
  step: PortfolioNewStep;
  onStepChange: (step: PortfolioNewStep) => void;
  draft: PortfolioDraft;
  onDraftChange: (draft: PortfolioDraft) => void;
  onCreate: () => void;
  /** 계좌 상세에서 들어왔으면 그 계좌 — 종목 단계에서 그 계좌 종목으로 채울 수 있다. */
  entryAccountId?: string | null;
  /** 이름 칸에 커서를 둘 때가 됐는지 (화면이 다 들어왔는지). */
  focusName?: boolean;
}) {
  useCopyVersion();
  const [confirmingUnder, setConfirmingUnder] = useState(false);
  const hasStocks = draft.allocations.length > 0;
  const stepOrder = useStepOrder();
  const stepIndex = stepOrder.indexOf(step);
  const isLastStep = stepIndex === stepOrder.length - 1;
  const stepNames: Record<PortfolioNewStep, string> = {
    name: m.portfolios_new_step_name(),
    stocks: m.portfolios_new_step_pick(),
    weights: m.portfolios_new_step_weights(),
    drift: m.portfolios_new_step_drift(),
    accounts: m.portfolios_new_step_accounts(),
  };
  const progressSteps = stepOrder.map(
    (s, i): StepProgressItem => ({
      key: s,
      label: m.portfolios_new_step_label({ index: i + 1, name: stepNames[s] }),
      state: i < stepIndex ? "done" : "pending",
      // 앞 단계로만 돌아갈 수 있다 (다음 단계는 "다음" 으로).
      disabled: i > stepIndex,
    })
  );

  const total = allocationTotal(draft.allocations);
  // 합계가 100% 를 넘으면 넘어갈 수 없고, 모자라면 한 번 묻는다 (남은 비중은 현금으로 본다).
  const overLimit = step === "weights" && total > MAX_TOTAL_PERCENT;
  // 이름 없이 만들지 않는다 — 이름을 적어야 다음으로 간다.
  const nameMissing = step === "name" && draft.name.trim() === "";
  const driftMissing = step === "drift" && draft.driftThreshold === "";
  // 종목이 없는 포트폴리오는 만들지 않는다.
  const stocksMissing = step === "stocks" && !hasStocks;
  const goNext = () => {
    const nextStep = stepOrder[stepIndex + 1];
    if (!nextStep) {
      onCreate();
      return;
    }
    if (nextStep === "weights") {
      onDraftChange({ ...draft, allocations: withStartingWeights(draft.allocations) });
    }
    onStepChange(nextStep);
  };
  const next = () => {
    if (step === "weights" && total < MAX_TOTAL_PERCENT) {
      setConfirmingUnder(true);
      return;
    }
    goNext();
  };
  const nextLabel = isLastStep ? m.portfolios_new_submit() : m.common_next();

  return (
    <div className="pb-x6">
      <div className="flex flex-col px-x4 pt-x1">
        <StepProgress
          steps={progressSteps}
          currentIndex={stepIndex}
          onSelect={(i) => {
            const target = stepOrder[i];
            if (target && i < stepIndex) onStepChange(target);
          }}
          ariaLabel={m.portfolios_new_steps_label()}
        />
        <span className="t3-regular text-fg-neutral-subtle tabular-nums">
          {stepIndex + 1}/{stepOrder.length}
        </span>
      </div>
      {step === "name" && (
        <NameStep
          name={draft.name}
          onNameChange={(name) => onDraftChange({ ...draft, name })}
          focus={focusName}
        />
      )}
      {step === "stocks" && (
        <AllocationPickStep
          allocations={draft.allocations}
          onAllocationsChange={(allocations) => onDraftChange({ ...draft, allocations })}
          entryAccountId={entryAccountId}
        />
      )}
      {step === "weights" && (
        <AllocationWeightsStep
          creating
          allocations={draft.allocations}
          onAllocationsChange={(allocations) => onDraftChange({ ...draft, allocations })}
        />
      )}
      {step === "drift" && (
        <>
          <StepHeading
            title={m.portfolios_new_question_drift()}
            description={m.portfolios_new_drift_description()}
          />
          <div className="px-x4">
            <DriftRuleFields
              mode={draft.driftMode}
              onModeChange={(driftMode) => onDraftChange({ ...draft, driftMode })}
              draft={draft.driftThreshold}
              onDraftChange={(driftThreshold) => onDraftChange({ ...draft, driftThreshold })}
              exampleTarget={exampleTargetPercent(draft.allocations)}
            />
          </div>
        </>
      )}
      {step === "accounts" && (
        <AccountsStep
          allocations={draft.allocations}
          accountIds={draft.accountIds}
          onAccountIdsChange={(accountIds) => onDraftChange({ ...draft, accountIds })}
        />
      )}
      <BottomAction>
        <ActionButton
          size="large"
          className="w-full"
          onClick={next}
          disabled={overLimit || nameMissing || driftMissing || stocksMissing}
        >
          {nextLabel}
        </ActionButton>
      </BottomAction>
      <ConfirmDialog
        open={confirmingUnder}
        onOpenChange={setConfirmingUnder}
        title={m.portfolios_new_under_title({ total: total.toFixed(1) })}
        description={m.portfolios_new_under_description({
          remaining: (MAX_TOTAL_PERCENT - total).toFixed(1),
        })}
        confirmLabel={m.portfolios_new_under_confirm()}
        confirmVariant="neutralSolid"
        onConfirm={goNext}
      />
    </div>
  );
}

function NameStep({
  name,
  onNameChange,
  focus,
}: {
  name: string;
  onNameChange: (name: string) => void;
  focus: boolean;
}) {
  useCopyVersion();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focus) return;
    // 화면(SEED AppScreen)이 들어오기를 마치면 자기 층에 포커스를 준다 — 부모 효과라 이 효과 뒤에 돈다. 다음 프레임에 가져온다.
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [focus]);
  return (
    <>
      <StepHeading
        title={m.portfolios_new_question_name()}
        description={m.portfolios_new_name_hint()}
      />
      <div className="px-x4">
        <TextField value={name} onValueChange={({ value }) => onNameChange(value)}>
          <TextFieldInput
            aria-label={m.portfolios_new_name_label()}
            placeholder={m.portfolios_new_name_placeholder()}
            ref={inputRef}
          />
        </TextField>
      </div>
    </>
  );
}

function AccountsStep({
  allocations,
  accountIds,
  onAccountIdsChange,
}: {
  allocations: NewAllocation[];
  accountIds: string[];
  onAccountIdsChange: (accountIds: string[]) => void;
}) {
  useCopyVersion();
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 고를 때 어떤 계좌인지 알아보게 지금 시세로 계산한 평가금액을 같이 보인다 (계좌 목록과 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const portfolioByAccount = useMemo(() => accountPortfolioMap(portfolios), [portfolios]);
  const picked = useMemo(() => new Set(accountIds), [accountIds]);
  // 포트폴리오에 없는 종목을 가진 계좌는 연결할 수 없다 (몇 개인지 알려 준다).
  const outsideCount = useMemo(
    () =>
      new Map(
        storedInvestments.map((inv) => [inv.id, stocksOutsidePortfolio(inv, allocations).length])
      ),
    [storedInvestments, allocations]
  );
  const blocked = (id: string) => (outsideCount.get(id) ?? 0) > 0;
  // 들어온 계좌처럼 미리 골라 둔 계좌가 연결할 수 없게 됐으면 고른 것에서 뺀다.
  useEffect(() => {
    const kept = accountIds.filter((id) => (outsideCount.get(id) ?? 0) === 0);
    if (kept.length !== accountIds.length) onAccountIdsChange(kept);
  }, [accountIds, outsideCount, onAccountIdsChange]);
  const toggle = (id: string) =>
    onAccountIdsChange(picked.has(id) ? accountIds.filter((a) => a !== id) : [...accountIds, id]);

  return (
    <>
      <StepHeading
        title={m.portfolios_new_question_accounts()}
        description={m.portfolios_new_accounts_description()}
      />
      <List as="fieldset">
        {investments.map((inv) => {
          // 아직 만들지 않은 포트폴리오라 어느 포트폴리오에 연결된 계좌든 "다른 포트폴리오" 다 — 고르면 옮긴다.
          const other = otherLinkedPortfolio(portfolioByAccount, inv.id, "");
          const otherName = other
            ? other.name || m.portfolios_detail_accounts_other_portfolio()
            : null;
          const moving = otherName !== null && picked.has(inv.id);
          const outside = outsideCount.get(inv.id) ?? 0;
          return (
            <ListCheckItem
              key={inv.id}
              title={inv.accountName || m.portfolios_detail_accounts_unnamed()}
              detail={
                <>
                  <span className="tabular-nums">
                    {numberToKorean(inv.value) || m.common_zero_won()}
                  </span>
                  {outside > 0 && (
                    <>
                      {" · "}
                      {m.portfolios_link_blocked_outside({ count: outside })}
                    </>
                  )}
                  {outside === 0 && otherName !== null && (
                    <>
                      {" · "}
                      {/* 고르면 다른 포트폴리오에서 빠진다 — 놓치지 않게 경고색으로. */}
                      <span className={cn(moving && "text-fg-warning")}>
                        {moving
                          ? m.portfolios_new_accounts_moving({ portfolio: otherName })
                          : m.portfolios_detail_accounts_linked_elsewhere({
                              portfolio: otherName,
                            })}
                      </span>
                    </>
                  )}
                </>
              }
              suffix={
                <div className="flex items-center gap-x2">
                  <Badge variant="weak">{accountKindLabel(inv.country, inv.accountKind)}</Badge>
                  <Checkmark tone="neutral" size="large" />
                </div>
              }
              checked={picked.has(inv.id)}
              disabled={blocked(inv.id)}
              onCheckedChange={() => toggle(inv.id)}
            />
          );
        })}
      </List>
    </>
  );
}
