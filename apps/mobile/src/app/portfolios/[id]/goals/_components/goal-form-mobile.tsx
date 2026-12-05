import { useMemo, useState } from "react";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import {
  formatMoneyDraft,
  sanitizePercentDraft,
  WON_PER_MANWON,
} from "@mobile/components/mobile/input-format";
import { MoneyField } from "@mobile/components/mobile/money-field";
import { PlantAvatar } from "@mobile/features/garden/components/plant-avatar";
import { PLANT_KINDS, plantKindLabel } from "@mobile/features/garden/plant-3d/plant-options";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type {
  PlantKind,
  PlantProgress,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import {
  amountPresetSteps,
  GOAL_PERCENT_PRESETS,
  type GoalIncreaseMode,
  goalFromIncrease,
  goalPresetBase,
} from "@mobile/features/portfolio/utils/goal-presets";
import {
  currentWishOf,
  openGoalOf,
  progressOf,
} from "@mobile/features/portfolio/utils/goal-progress";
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
import { Chip } from "@mobile/seed-design/ui/chip";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { SegmentedControl, SegmentedControlItem } from "@mobile/seed-design/ui/segmented-control";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { numberToKorean, parseNumericString } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/**
 * 목표 만들기(`/portfolios/:id/goals/new`, 씨앗 심기)와 목표 금액 고치기(`/portfolios/:id/goals/:goal/edit`).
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
  const plant = useMemo(
    () => portfolioPlantView(portfolio, linkedAccounts, prices, now),
    [portfolio, linkedAccounts, prices, now]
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

/**
 * 목표 만들기 화면의 제목·설명. 방금 목표를 이뤘으면(`harvestedWish` 가 있으면) 다시 심기 — 그때만 맨 위 설명이 있다
 * (처음 심을 때는 목표 금액 아래 설명이 같은 말을 한다).
 */
export function goalNewText(harvestedWish: string | undefined): {
  title: string;
  description: string | null;
} {
  if (harvestedWish === undefined) {
    return { title: m.portfolios_goal_new_title(), description: null };
  }
  return {
    title: m.portfolios_goal_new_title_again(),
    description: harvestedWish
      ? m.portfolios_goal_new_description_harvested_wish({ wish: harvestedWish })
      : m.portfolios_goal_new_description_harvested(),
  };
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
  if (base === null || increase.draft.trim() === "") return null;
  return goalFromIncrease(base, increase.mode, parseNumericString(increase.draft));
}

/** 지금 목표를 칸에 — 기준 금액보다 큰 만큼을 만원으로 (아니면 빈 칸). */
export function goalIncreaseOf(goal: number | null, base: number | null): GoalIncrease {
  if (goal === null || base === null || goal <= base) return { mode: "amount", draft: "" };
  return {
    mode: "amount",
    draft: formatMoneyDraft(String(Math.ceil((goal - base) / WON_PER_MANWON))),
  };
}

/** 칩이 칸에 넣는 값 — 퍼센트 숫자 또는 만원 수. */
function chipDraft(mode: GoalIncreaseMode, value: number): string {
  return mode === "percent" ? String(value) : formatMoneyDraft(String(value / WON_PER_MANWON));
}

/**
 * 목표 금액 칸 — 지금 금액(`base`)에 얼마를 더할지 퍼센트나 금액(만원)으로 고르고 적는다. 칩(+5% … / +100만원 …)이 더할
 * 값을 바꿔 넣고, 칸의 값이 어느 칩과 같으면 그 칩이 골라진 것으로 보인다. 아래에 "현재 → 목표" 를 보여준다. 시세가 다
 * 오기 전(기준 금액을 모를 때)에는 칩과 목표를 두지 않는다.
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
  const chips = useMemo(() => {
    if (base === null) return [];
    if (mode === "amount") return amountPresetSteps(base);
    // 지금 금액이 0 이면 퍼센트를 더해도 0 이라 칩을 두지 않는다.
    return base > 0 ? [...GOAL_PERCENT_PRESETS] : [];
  }, [base, mode]);
  const selected = chips.find((chip) => chipDraft(mode, chip) === draft);
  const goal = goalAmountOf(base, value);
  return (
    <div className="flex flex-col gap-x3">
      {label && <p className="t5-bold">{label}</p>}
      <SegmentedControl
        aria-label={m.portfolios_goal_increase_mode_label()}
        value={mode}
        onValueChange={(next) => onValueChange({ mode: next as GoalIncreaseMode, draft: "" })}
        className="w-full"
      >
        <SegmentedControlItem value="percent">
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
      {chips.length > 0 && (
        <Chip.RadioRoot
          aria-label={m.portfolios_goal_preset_label()}
          value={selected === undefined ? "" : String(selected)}
          onValueChange={(key) => onValueChange({ mode, draft: chipDraft(mode, Number(key)) })}
          className="flex flex-wrap gap-x2"
        >
          {chips.map((chip) => (
            <Chip.RadioItem key={chip} value={String(chip)} size="small" variant="outlineStrong">
              <Chip.Label>
                {mode === "percent"
                  ? m.portfolios_goal_preset_percent({ percent: chip })
                  : m.portfolios_goal_preset_amount({ amount: numberToKorean(chip) })}
              </Chip.Label>
            </Chip.RadioItem>
          ))}
        </Chip.RadioRoot>
      )}
      {base !== null && (
        <p className="t4-regular text-fg-neutral-muted tabular-nums">
          {goal === null
            ? m.portfolios_goal_increase_current({
                current: numberToKorean(base) || m.common_zero_won(),
              })
            : m.portfolios_goal_increase_result({
                current: numberToKorean(base) || m.common_zero_won(),
                goal: numberToKorean(goal),
              })}
        </p>
      )}
    </div>
  );
}

/** 목표를 정하지 못했을 때 — 시세를 기다리는 중이거나, 더할 값을 적지 않았다. */
function goalMissingMessage(base: number | null): string {
  return base === null
    ? m.portfolios_goal_error_prices_loading()
    : m.portfolios_goal_error_no_increase();
}

// ─── 목표 만들기 (씨앗 심기) ─────────────────────────────────────────────────

/**
 * 목표 만들기 (`/portfolios/:id/goals/new`). 진행 중인 목표가 있으면 만들 수 없다 (그 목표를 이루고 수확한 뒤).
 * `harvested` 면 방금 수확한 뒤 다시 심기라 설명이 수확한 목표의 소원을 말한다. 심으면 닫는다.
 */
export function PortfolioGoalNewMobile({ id, harvested }: { id: string; harvested: boolean }) {
  useCopyVersion();
  const portfolio = usePortfolioStore((s) => s.portfolios.find((p) => p.id === id));
  if (!portfolio) return <NotFound title={m.portfolios_detail_not_found_title()} />;
  return <GoalNewScreen portfolio={portfolio} harvested={harvested} />;
}

/** 가장 최근에 수확한 목표의 소원 (수확한 목표가 없으면 undefined). */
export function lastHarvestedWish(portfolio: Pick<PortfolioItem, "goals">): string | undefined {
  const ended = portfolio.goals.filter((g) => g.endedAt !== null);
  if (ended.length === 0) return undefined;
  const last = ended.reduce((a, b) => (b.seq > a.seq ? b : a));
  return currentWishOf(last)?.text ?? "";
}

function GoalNewScreen({ portfolio, harvested }: { portfolio: PortfolioItem; harvested: boolean }) {
  const { progress, valuation, kind } = usePlantState(portfolio);
  const plantSeed = usePortfolioStore((s) => s.plantSeed);
  const { pop } = useFlow();
  // 심은 뒤 닫히는 동안 진행 중 목표가 생겨도 "찾을 수 없어요" 로 바뀌지 않게 한다.
  const [planted, setPlanted] = useState(false);
  if (!planted && openGoalOf(portfolio) !== null) {
    return <NotFound title={m.portfolios_goal_not_found_title()} />;
  }
  return (
    <GoalNewForm
      description={goalNewText(harvested ? lastHarvestedWish(portfolio) : undefined).description}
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
 * 씨앗 심기 폼 — 식물 종류, 목표 금액(필수, 수확까지의 최종 목표, 프리셋, `nextGoalError`), 이루면 하고 싶은 일(선택).
 * 새 식물이라 소원은 비어 있다.
 */
export function GoalNewForm({
  description,
  initialKind,
  progress,
  valuation,
  onPlant,
}: {
  /** 맨 위 설명 (없으면 그리지 않는다). */
  description: string | null;
  initialKind: PlantKind;
  progress: Pick<PlantProgress, "goalHistory" | "fruitGoal">;
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">;
  onPlant: (input: { plantKind: PlantKind; wish: string; goalAmount: number }) => void;
}) {
  useCopyVersion();
  const [kind, setKind] = useState<PlantKind>(initialKind);
  const [wish, setWish] = useState("");
  const [increase, setIncrease] = useState<GoalIncrease>(EMPTY_GOAL_INCREASE);
  const [goalError, setGoalError] = useState<string | undefined>();
  const invalidWish = wishError(wish) !== null;
  const base = goalPresetBase(valuation);

  const plant = () => {
    const goalAmount = goalAmountOf(base, increase);
    if (goalAmount === null) {
      setGoalError(goalMissingMessage(base));
      return;
    }
    const error = nextGoalError(progress, goalAmount, valuation);
    if (error) {
      setGoalError(nextGoalErrorMessage(error));
      return;
    }
    onPlant({ plantKind: kind, wish: wish.trim(), goalAmount });
  };

  return (
    <div className="px-x4 pt-x4 pb-x6">
      {description && <p className="t4-regular text-fg-neutral-subtle pb-x3">{description}</p>}
      <div className="flex flex-col items-center gap-x3 pb-x4">
        <PlantAvatar stage="sapling" kind={kind} size={72} />
        <SegmentedControl
          aria-label={m.portfolios_goal_new_kind_label()}
          value={kind}
          onValueChange={(next) => setKind(next as PlantKind)}
          className="w-full"
        >
          {PLANT_KINDS.map((k) => (
            <SegmentedControlItem key={k} value={k}>
              {plantKindLabel(k)}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>
      <div className="pb-x4">
        <GoalAmountField
          label={m.portfolios_goal_amount()}
          value={increase}
          onValueChange={(next) => {
            setIncrease(next);
            setGoalError(undefined);
          }}
          errorMessage={goalError}
          base={base}
        />
        <p className="t3-regular text-fg-neutral-subtle pt-x2">
          {base === null
            ? m.portfolios_goal_error_prices_loading()
            : m.portfolios_goal_growth_hint()}
        </p>
      </div>
      <TextField
        label={m.portfolios_goal_wish()}
        value={wish}
        onValueChange={({ value }) => setWish(value)}
        description={m.portfolios_goal_new_wish_description()}
        maxGraphemeCount={WISH_MAX_LENGTH}
        invalid={invalidWish}
      >
        <TextFieldInput
          placeholder={m.portfolios_goal_new_wish_placeholder()}
          maxLength={WISH_MAX_LENGTH}
        />
      </TextField>
      <BottomAction>
        <ActionButton size="large" className="w-full" disabled={invalidWish} onClick={plant}>
          {m.portfolios_goal_new_submit()}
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
      onSave={(amount) => {
        if (!setPlantGoal(portfolio.id, amount, valuation)) return;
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
  /** `null` 이면 목표를 지운다. */
  onSave: (amount: number | null) => void;
}) {
  useCopyVersion();
  const finalGoal = finalGoalOf(progress);
  const base = goalPresetBase(valuation);
  const [increase, setIncrease] = useState<GoalIncrease>(() => goalIncreaseOf(finalGoal, base));
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    const amount = goalAmountOf(base, increase);
    if (amount === null) {
      setError(goalMissingMessage(base));
      return;
    }
    const invalid = nextGoalError(progress, amount, valuation);
    if (invalid) {
      setError(nextGoalErrorMessage(invalid));
      return;
    }
    onSave(amount);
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
