import { useEffect, useMemo, useState } from "react";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import {
  formatMoneyDraft,
  sanitizePercentDraft,
  WON_PER_MANWON,
} from "@mobile/components/mobile/input-format";
import { MoneyField } from "@mobile/components/mobile/money-field";
import { StepProgress, type StepProgressItem } from "@mobile/components/mobile/step-progress";
import { Plant3DView } from "@mobile/features/garden/components/plant-3d-view";
import {
  PLANT_KINDS,
  type PlantOptions,
  plantKindLabel,
} from "@mobile/features/garden/plant-3d/plant-options";
import { hashString, potForPortfolio } from "@mobile/features/garden/utils/garden-home";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import {
  driftStartOf,
  useDriftSinceStore,
} from "@mobile/features/portfolio/stores/drift-since-store";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type {
  PlantKind,
  PlantProgress,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import {
  type GoalIncreaseMode,
  type GoalIncreaseValue,
  goalFromIncrease,
  goalPresetBase,
} from "@mobile/features/portfolio/utils/goal-presets";
import { openGoalOf, progressOf } from "@mobile/features/portfolio/utils/goal-progress";
import {
  finalGoalOf,
  nextGoalError,
  nextGoalErrorMessage,
  WISH_MAX_LENGTH,
  wishError,
} from "@mobile/features/portfolio/utils/plant-season";
import type { PortfolioValuation } from "@mobile/features/portfolio/utils/portfolio-plant";
import { portfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { resolvePortfolioAccounts } from "@mobile/features/portfolio/utils/resolve-portfolio-accounts";
import { useHourlyNow } from "@mobile/features/portfolio/utils/use-portfolio-plants";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { SegmentedControl, SegmentedControlItem } from "@mobile/seed-design/ui/segmented-control";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { numberToKorean, parseNumericString } from "@mobile/utils/number-format";
import { GOAL_INCREASE_MAX_PERCENT } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow, useStepFlow } from "@stackflow/react";

/**
 * 목표 정하기(`/portfolios/:id/goals/new`)와 목표 금액 고치기(`/portfolios/:id/goals/:goal/edit`).
 * 예전에는 포트폴리오 상세의 바텀시트였다 — 키보드가 올라와도 공간이 넉넉하고, 주소로 바로 열 수 있게 화면으로 둔다.
 * 저장하면 화면을 닫고(뒤로) 포트폴리오 상세로 돌아간다.
 */

/** 화면이 보는 지금 식물 — 진행·평가금액 (포트폴리오 상세와 같은 계산). */
function usePlantState(portfolio: PortfolioItem): {
  progress: PlantProgress;
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">;
  kind: PlantKind;
} {
  const investments = useInvestmentStore((s) => s.investments);
  const stored = useMemo(
    () => resolvePortfolioAccounts(portfolio, investments),
    [portfolio, investments]
  );
  const linkedAccounts = useLiveAccounts(stored);
  const holdings = useMemo(
    () => linkedAccounts.flatMap((inv) => inv.holdings ?? []),
    [linkedAccounts]
  );
  const { prices } = useStockPrices(holdings);
  const now = useHourlyNow();
  const driftSince = useDriftSinceStore((s) => driftStartOf(s.since, portfolio.id));
  const plant = useMemo(
    () => portfolioPlantView(portfolio, linkedAccounts, prices, now, driftSince),
    [portfolio, linkedAccounts, prices, now, driftSince]
  );
  const progress = useMemo(() => progressOf(portfolio), [portfolio]);
  return { progress, valuation: plant, kind: plant.kind };
}

function NotFound({ title }: { title: string }) {
  useCopyVersion();
  const { pop } = useFlow();
  return (
    // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없다 (포트폴리오 상세와 같다)
    <div className="flex min-h-[60dvh] flex-col">
      <ResultSection
        title={title}
        description={m.common_not_found_description()}
        primaryActionProps={{ children: m.common_go_back(), onClick: () => pop() }}
      />
    </div>
  );
}

/** 목표 칸의 값 — 무엇으로 더할지와 적은 값 (퍼센트 숫자 또는 만원 수, 쉼표 포함). */
export interface GoalIncrease {
  mode: GoalIncreaseMode;
  draft: string;
}

/** 빈 목표 칸 (퍼센트로 시작). */
export const EMPTY_GOAL_INCREASE: GoalIncrease = { mode: "percent", draft: "" };

/** 적은 값으로 정한 목표 (원). 기준 금액을 모르거나(시세 대기) 더할 값이 없으면 null. */
export function goalAmountOf(base: number | null, increase: GoalIncrease): number | null {
  if (base === null || increase.draft.trim() === "" || percentTooHigh(increase)) return null;
  return goalFromIncrease(base, increase.mode, parseNumericString(increase.draft));
}

/** 목표 칸의 값을 정한 방식과 적은 값으로 (목표 레코드에 적는다). */
function increaseValueOf(increase: GoalIncrease): GoalIncreaseValue {
  return { mode: increase.mode, value: parseNumericString(increase.draft) };
}

/** 지금 목표를 칸에 — 기준 금액보다 큰 만큼을 만원으로 (아니면 빈 칸). */
export function goalIncreaseOf(goal: number | null, base: number | null): GoalIncrease {
  if (goal === null || base === null || goal <= base) return { mode: "amount", draft: "" };
  return {
    mode: "amount",
    draft: formatMoneyDraft(String(Math.ceil((goal - base) / WON_PER_MANWON))),
  };
}

/**
 * 목표 금액 칸 — 지금 금액(`base`)에 얼마를 더할지 퍼센트나 금액(만원)으로 고르고 적는다. 위에 지금 금액과 목표를
 * 보여준다 (칸 위에, 목표는 크게). 시세가 다 오기 전(기준 금액을 모를 때)에는 목표를 두지 않는다.
 */
export function GoalAmountField({
  value,
  onValueChange,
  errorMessage,
  base,
  label,
  autoFocus,
}: {
  value: GoalIncrease;
  onValueChange: (value: GoalIncrease) => void;
  errorMessage?: string;
  /** 기준 금액 (`goalPresetBase`). null 이면 시세를 기다리는 중. */
  base: number | null;
  /** 화면에 보이는 라벨. 없으면 "목표 금액" 은 스크린리더 이름으로만. */
  label?: string;
  autoFocus?: boolean;
}) {
  useCopyVersion();
  const { mode, draft } = value;
  const goal = goalAmountOf(base, value);
  // 지금 금액이 0원이면 몇 % 를 더해도 0원이라 % 로는 정할 수 없다 — 만원 단위로 옮긴다.
  const percentBlocked = base === 0;
  useEffect(() => {
    if (percentBlocked && mode === "percent") onValueChange({ mode: "amount", draft: "" });
  }, [percentBlocked, mode, onValueChange]);
  return (
    <div className="flex flex-col gap-x3">
      {label && <p className="t5-bold">{label}</p>}
      {/* 칸의 설명이 아니라 이 화면의 답 — 칸보다 위에, 지금 금액과 정한 목표를 줄마다 크게 (목표가 가장 크다).
          목표 줄은 늘 두어 적는 동안 칸이 움직이지 않게 한다 (적기 전에는 "—"). */}
      {base !== null && (
        <dl className="flex flex-col gap-x2 pb-x2 tabular-nums">
          <div className="flex items-baseline justify-between">
            <dt className="t5-regular text-fg-neutral-subtle">
              {m.portfolios_goal_increase_current()}
            </dt>
            <dd className="t6-bold">{numberToKorean(base) || m.common_zero_won()}</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="t5-regular text-fg-neutral-subtle">
              {m.portfolios_goal_increase_goal()}
            </dt>
            <dd className={goal === null ? "t8-bold text-fg-neutral-muted" : "t8-bold"}>
              {goal === null ? "—" : numberToKorean(goal)}
            </dd>
          </div>
        </dl>
      )}
      <SegmentedControl
        aria-label={m.portfolios_goal_increase_mode_label()}
        value={mode}
        onValueChange={(next) => onValueChange({ mode: next as GoalIncreaseMode, draft: "" })}
        className="w-full"
      >
        <SegmentedControlItem value="percent" disabled={percentBlocked}>
          {m.portfolios_goal_increase_percent()}
        </SegmentedControlItem>
        <SegmentedControlItem value="amount">
          {m.portfolios_goal_increase_amount()}
        </SegmentedControlItem>
      </SegmentedControl>
      {mode === "amount" ? (
        <MoneyField
          ariaLabel={m.portfolios_goal_increase_amount_label()}
          value={draft}
          onValueChange={(next) => onValueChange({ mode, draft: next })}
          errorMessage={errorMessage}
          autoFocus={autoFocus}
          unit="manwon"
        />
      ) : (
        <TextField
          value={draft}
          onValueChange={({ value: next }) =>
            onValueChange({ mode, draft: sanitizePercentDraft(next) })
          }
          suffix="%"
          invalid={!!errorMessage}
          errorMessage={errorMessage}
        >
          <TextFieldInput
            inputMode="decimal"
            placeholder="0"
            autoFocus={autoFocus}
            aria-label={m.portfolios_goal_increase_percent_label()}
          />
        </TextField>
      )}
    </div>
  );
}

/** 퍼센트가 정할 수 있는 가장 큰 값(`GOAL_INCREASE_MAX_PERCENT`)을 넘는다. */
function percentTooHigh(increase: GoalIncrease): boolean {
  return (
    increase.mode === "percent" && parseNumericString(increase.draft) > GOAL_INCREASE_MAX_PERCENT
  );
}

/** 목표를 정하지 못했을 때 — 시세를 기다리는 중이거나, 퍼센트가 너무 크거나, 더할 값을 적지 않았다. */
function goalMissingMessage(base: number | null, increase: GoalIncrease): string {
  if (base === null) return m.portfolios_goal_error_prices_loading();
  if (percentTooHigh(increase)) {
    return m.portfolios_goal_error_percent_too_high({
      max: GOAL_INCREASE_MAX_PERCENT.toLocaleString("ko-KR"),
    });
  }
  return m.portfolios_goal_error_no_increase();
}

// ─── 목표 정하기 ─────────────────────────────────────────────────────────────

/** 목표 정하기의 단계 — 식물 고르기 → 얼마나 더 모을지 → 이루면 하고 싶은 일. */
export const GOAL_NEW_STEPS = ["kind", "amount", "wish"] as const;
export type GoalNewStep = (typeof GOAL_NEW_STEPS)[number];

/**
 * 목표 정하기 (`/portfolios/:id/goals/new`). 진행 중인 목표가 있으면 만들 수 없다 (그 목표를 이룬 뒤).
 * 처음 정할 때와 목표를 이룬 뒤 다음 목표를 정할 때가 같은 화면이다. 정하면 닫는다.
 */
export function PortfolioGoalNewMobile({ id }: { id: string }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title={m.portfolios_detail_not_found_title()} />;
  return <GoalNewScreen portfolio={portfolio} />;
}

function GoalNewScreen({ portfolio }: { portfolio: PortfolioItem }) {
  const { progress, valuation, kind } = usePlantState(portfolio);
  const plantSeed = usePortfolioStore((s) => s.plantSeed);
  const { pop } = useFlow();
  // 단계는 화면 안의 step 이다 — 앱 바·시스템 뒤로가기가 이전 단계로 가고, 적은 값은 그대로 남는다.
  const { steps } = useActivity();
  const { pushStep, popStep } = useStepFlow("PortfolioGoalNew");
  const step = GOAL_NEW_STEPS[Math.min(steps.length, GOAL_NEW_STEPS.length) - 1] ?? "kind";
  const stepIndex = GOAL_NEW_STEPS.indexOf(step);
  // 정한 뒤 닫히는 동안 진행 중 목표가 생겨도 "찾을 수 없어요" 로 바뀌지 않게 한다.
  const [planted, setPlanted] = useState(false);
  if (!planted && openGoalOf(portfolio) !== null) {
    return <NotFound title={m.portfolios_goal_not_found_title()} />;
  }
  return (
    <GoalNewForm
      portfolioId={portfolio.id}
      step={step}
      onStepChange={(next) => {
        const nextIndex = GOAL_NEW_STEPS.indexOf(next);
        if (nextIndex > stepIndex) {
          pushStep({ id: portfolio.id });
          return;
        }
        for (let i = stepIndex; i > nextIndex; i--) popStep();
      }}
      initialKind={kind}
      progress={progress}
      valuation={valuation}
      onPlant={(input) => {
        if (!plantSeed(portfolio.id, input, valuation)) return;
        setPlanted(true);
        pop();
      }}
    />
  );
}

/**
 * 목표 정하기 폼 — 한 단계에 하나만 묻는다: 식물 종류 → 목표 금액(필수, 이루기까지의 최종 목표,
 * `nextGoalError`) → 이루면 하고 싶은 일(선택). 위에 진행 칸(리밸런싱 진행과 같은 모양), 아래에 다음·정하기.
 * 단계는 화면이 쥔다 (`step`·`onStepChange`) — 적은 값은 이 폼이 쥐고 있어 단계를 오가도 남는다.
 */
export function GoalNewForm({
  portfolioId,
  step,
  onStepChange,
  initialKind,
  progress,
  valuation,
  onPlant,
}: {
  /** 3D 식물의 화분·모양을 정원과 같게 (`potForPortfolio`). */
  portfolioId: string;
  step: GoalNewStep;
  onStepChange: (step: GoalNewStep) => void;
  initialKind: PlantKind;
  progress: Pick<PlantProgress, "goalHistory" | "fruitGoal">;
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">;
  onPlant: (input: {
    plantKind: PlantKind;
    wish: string;
    goalAmount: number;
    increase: GoalIncreaseValue;
  }) => void;
}) {
  useCopyVersion();
  const [kind, setKind] = useState<PlantKind>(initialKind);
  const [wish, setWish] = useState("");
  const [increase, setIncrease] = useState<GoalIncrease>(EMPTY_GOAL_INCREASE);
  const [goalError, setGoalError] = useState<string | undefined>();
  const invalidWish = wishError(wish) !== null;
  const base = goalPresetBase(valuation);
  const stepIndex = GOAL_NEW_STEPS.indexOf(step);
  // 고른 종류가 목표를 이뤄 다 자란 모습(꽃·열매)을 정원과 같은 3D 그림·같은 화분으로.
  const plantOptions = useMemo<PlantOptions>(
    () => ({
      stage: "bloom",
      kind,
      ripe: true,
      empty: false,
      rain: 0,
      wilt: 0,
      needsRebalance: false,
      pot: potForPortfolio(portfolioId),
      seed: hashString(portfolioId) % 1000,
    }),
    [kind, portfolioId]
  );

  /** 목표 금액 단계로 돌아가 오류를 보인다. */
  const showGoalError = (message: string): null => {
    setGoalError(message);
    if (step !== "amount") onStepChange("amount");
    return null;
  };

  /** 적은 목표 금액 (원). 틀리면 오류를 보이고 null. */
  const checkedGoal = (): number | null => {
    const goalAmount = goalAmountOf(base, increase);
    if (goalAmount === null) return showGoalError(goalMissingMessage(base, increase));
    const invalid = nextGoalError(progress, goalAmount, valuation);
    if (invalid) return showGoalError(nextGoalErrorMessage(invalid));
    return goalAmount;
  };

  const next = () => {
    if (step === "kind") {
      onStepChange("amount");
      return;
    }
    if (step === "amount") {
      if (checkedGoal() !== null) onStepChange("wish");
      return;
    }
    const goalAmount = checkedGoal();
    if (goalAmount === null) return;
    onPlant({
      plantKind: kind,
      wish: wish.trim(),
      goalAmount,
      increase: increaseValueOf(increase),
    });
  };

  const stepNames: Record<GoalNewStep, string> = {
    kind: m.portfolios_goal_new_kind_label(),
    amount: m.portfolios_goal_amount(),
    wish: m.portfolios_goal_wish(),
  };
  const progressSteps = GOAL_NEW_STEPS.map(
    (s, i): StepProgressItem => ({
      key: s,
      label: m.portfolios_goal_new_step_label({ index: i + 1, name: stepNames[s] }),
      state: i < stepIndex ? "done" : "pending",
      // 앞 단계로만 돌아갈 수 있다 (다음 단계는 "다음" 으로 — 목표 금액을 확인한다).
      disabled: i > stepIndex,
    })
  );

  return (
    <div className="pb-x6">
      <div className="flex flex-col px-x4 pt-x1">
        <StepProgress
          steps={progressSteps}
          currentIndex={stepIndex}
          onSelect={(i) => {
            const target = GOAL_NEW_STEPS[i];
            if (target && i < stepIndex) onStepChange(target);
          }}
          ariaLabel={m.portfolios_goal_new_steps_label()}
        />
        <span className="t3-regular text-fg-neutral-subtle tabular-nums">
          {stepIndex + 1}/{GOAL_NEW_STEPS.length}
        </span>
      </div>
      <div className="px-x4 pt-x4">
        {step === "kind" && (
          <>
            <h2 className="t9-bold">{m.portfolios_goal_new_question_kind()}</h2>
            <p className="t4-regular text-fg-neutral-subtle pt-x1">
              {m.portfolios_goal_new_kind_description()}
            </p>
            <div className="flex flex-col gap-x4 pt-x4">
              <Plant3DView id={`${portfolioId}-goal-new`} options={plantOptions} />
              <SegmentedControl
                aria-label={m.portfolios_goal_new_kind_label()}
                value={kind}
                onValueChange={(value) => setKind(value as PlantKind)}
                className="w-full"
              >
                {PLANT_KINDS.map((k) => (
                  <SegmentedControlItem key={k} value={k}>
                    {plantKindLabel(k)}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
          </>
        )}
        {step === "amount" && (
          <>
            <h2 className="t9-bold">{m.portfolios_goal_new_question_amount()}</h2>
            <p className="t4-regular text-fg-neutral-subtle pt-x1 pb-x4">
              {base === null
                ? m.portfolios_goal_error_prices_loading()
                : m.portfolios_goal_new_amount_description()}
            </p>
            <GoalAmountField
              value={increase}
              onValueChange={(value) => {
                setIncrease(value);
                setGoalError(undefined);
              }}
              errorMessage={goalError}
              base={base}
              autoFocus
            />
          </>
        )}
        {step === "wish" && (
          <>
            <h2 className="t9-bold">{m.portfolios_goal_new_question_wish()}</h2>
            <p className="t4-regular text-fg-neutral-subtle pt-x1 pb-x4">
              {m.portfolios_goal_new_wish_intro()}
            </p>
            <TextField
              value={wish}
              onValueChange={({ value }) => setWish(value)}
              maxGraphemeCount={WISH_MAX_LENGTH}
              invalid={invalidWish}
            >
              <TextFieldInput
                aria-label={m.portfolios_goal_wish()}
                placeholder={m.portfolios_goal_new_wish_placeholder()}
                maxLength={WISH_MAX_LENGTH}
                autoFocus
              />
            </TextField>
          </>
        )}
      </div>
      <BottomAction>
        <ActionButton
          size="large"
          className="w-full"
          disabled={step === "wish" && invalidWish}
          onClick={next}
        >
          {step === "wish" ? m.portfolios_goal_new_submit() : m.common_next()}
        </ActionButton>
      </BottomAction>
    </div>
  );
}

// ─── 목표 금액 고치기 ───────────────────────────────────────────────────────

/**
 * 목표 금액 고치기 (`/portfolios/:id/goals/:goal/edit`, 진행 중 목표만). 열매가 열렸거나 끝난 목표면 고칠 수 없다.
 * 저장하거나 지우면 닫는다.
 */
export function PortfolioGoalEditMobile({ id, goalKey }: { id: string; goalKey: string }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title={m.portfolios_detail_not_found_title()} />;
  return <GoalEditScreen portfolio={portfolio} goalKey={goalKey} />;
}

function GoalEditScreen({ portfolio, goalKey }: { portfolio: PortfolioItem; goalKey: string }) {
  const { progress, valuation } = usePlantState(portfolio);
  const setPlantGoal = usePortfolioStore((s) => s.setPlantGoal);
  const { pop } = useFlow();
  // 지운 뒤 닫히는 동안 목표가 없어져도 "찾을 수 없어요" 로 바뀌지 않게 한다.
  const [saved, setSaved] = useState(false);
  const open = openGoalOf(portfolio);
  if (!saved && (open === null || open.id !== goalKey || progress.fruitGoal !== null)) {
    return <NotFound title={m.portfolios_goal_not_found_title()} />;
  }
  return (
    <GoalEditForm
      progress={progress}
      valuation={valuation}
      onSave={(amount, increase) => {
        if (!setPlantGoal(portfolio.id, amount, valuation, increase ?? null)) return;
        setSaved(true);
        pop();
      }}
    />
  );
}

/**
 * 목표 금액 고치기 폼 — 수확까지의 최종 목표를 고치거나(남은 단계 목표를 지금부터 다시 나눈다, `setSeasonGoal`)
 * 지운다(씨앗이면 빈 화분으로).
 */
export function GoalEditForm({
  progress,
  valuation,
  onSave,
}: {
  progress: Pick<PlantProgress, "goalHistory" | "fruitGoal" | "stageGoals" | "goalAmount">;
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">;
  /** `null` 이면 목표를 지운다. 정했으면 정한 방식과 적은 값도. */
  onSave: (amount: number | null, increase?: GoalIncreaseValue) => void;
}) {
  useCopyVersion();
  const finalGoal = finalGoalOf(progress);
  const base = goalPresetBase(valuation);
  const [increase, setIncrease] = useState<GoalIncrease>(() => goalIncreaseOf(finalGoal, base));
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    const amount = goalAmountOf(base, increase);
    if (amount === null) {
      setError(goalMissingMessage(base, increase));
      return;
    }
    const invalid = nextGoalError(progress, amount, valuation);
    if (invalid) {
      setError(nextGoalErrorMessage(invalid));
      return;
    }
    onSave(amount, increaseValueOf(increase));
  };

  return (
    <div className="px-x4 pt-x4 pb-x6">
      <p className="t4-regular text-fg-neutral-subtle pb-x3">
        {base === null
          ? m.portfolios_goal_error_prices_loading()
          : m.portfolios_goal_edit_description()}
      </p>
      <GoalAmountField
        value={increase}
        onValueChange={(next) => {
          setIncrease(next);
          setError(undefined);
        }}
        errorMessage={error}
        base={base}
        autoFocus
      />
      <BottomAction>
        <div className="flex w-full gap-x2">
          {/* 씨앗의 목표를 지우면 빈 화분으로 돌아간다. */}
          {finalGoal !== null && (
            <ActionButton variant="neutralWeak" size="large" flexGrow onClick={() => onSave(null)}>
              {m.portfolios_goal_edit_delete()}
            </ActionButton>
          )}
          <ActionButton size="large" flexGrow onClick={save}>
            {m.portfolios_goal_edit_save()}
          </ActionButton>
        </div>
      </BottomAction>
    </div>
  );
}
