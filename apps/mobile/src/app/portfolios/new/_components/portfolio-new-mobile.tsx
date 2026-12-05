import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowDownHorizlineLine,
  IconChevronRightLine,
  IconPlusLine,
} from "@karrotmarket/react-monochrome-icon";
import { setLeaveGuard } from "@mobile/app/_stack/stack-control";
import {
  AddAllocationFlow,
  EditAllocationSheet,
} from "@mobile/app/portfolios/[id]/_components/allocation-sheets";
import { ImportAllocationsSheet } from "@mobile/app/portfolios/[id]/_components/import-allocations-sheet";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { StepProgress, type StepProgressItem } from "@mobile/components/mobile/step-progress";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { accountKindLabel } from "@mobile/features/investments/utils/account-kind";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import {
  type NewAllocation,
  nextDefaultName,
  usePortfolioStore,
} from "@mobile/features/portfolio/stores/portfolio-store";
import { MAX_TOTAL_PERCENT } from "@mobile/features/portfolio/types/constants";
import type { PortfolioAllocation } from "@mobile/features/portfolio/types/types";
import {
  candidatesFromAccount,
  roundedToHundred,
} from "@mobile/features/portfolio/utils/allocation-import-candidates";
import {
  accountPortfolioMap,
  otherLinkedPortfolio,
} from "@mobile/features/portfolio/utils/portfolio-links";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Badge } from "@mobile/seed-design/ui/badge";
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListButtonItem, ListCheckItem, ListDivider } from "@mobile/seed-design/ui/list";
import { Snackbar, useSnackbarAdapter } from "@mobile/seed-design/ui/snackbar";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { numberToKorean, parseNumericString } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow, useStepFlow } from "@stackflow/react";

/**
 * 포트폴리오 만들기 (`/portfolios/new`) — 한 단계에 하나만 묻는다: 이름 → 종목 비중(선택) → 연결 계좌(선택).
 * 적은 값은 화면이 쥐고 있다가 마지막 "포트폴리오 만들기" 에서 한 번에 저장한다 — 중간에 나가면 아무것도
 * 남지 않는다. 만든 뒤에는 이 화면을 포트폴리오 상세로 바꾼다 (뒤로 가면 들어온 화면).
 */

/** 포트폴리오 만들기의 단계. */
export const PORTFOLIO_NEW_STEPS = ["name", "stocks", "accounts"] as const;
export type PortfolioNewStep = (typeof PORTFOLIO_NEW_STEPS)[number];

/** 만들기 전에 화면이 쥐는 값. */
export interface PortfolioDraft {
  name: string;
  allocations: NewAllocation[];
  accountIds: string[];
}

const stockKey = (a: Pick<NewAllocation, "market" | "ticker">) => `${a.market}:${a.ticker}`;

/** 비중 합계 (0.1% 단위 — 33.3% 세 개가 99.89999… 가 되지 않게). */
export const allocationTotal = (allocations: NewAllocation[]) =>
  Math.round(allocations.reduce((sum, a) => sum + (a.targetPercent || 0), 0) * 10) / 10;

/** 처음 상태 — 계좌 상세에서 들어오면 그 계좌를 골라 둔다. */
export function initialPortfolioDraft(accountId: string | null): PortfolioDraft {
  return { name: "", allocations: [], accountIds: accountId ? [accountId] : [] };
}

/** 처음 상태에서 무엇이든 바꿨는지 — 나갈 때 "그만둘까요?" 를 묻는다. */
export function isDraftChanged(draft: PortfolioDraft, initial: PortfolioDraft): boolean {
  if (draft.name.trim() !== "" || draft.allocations.length > 0) return true;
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
  const step =
    PORTFOLIO_NEW_STEPS[Math.min(steps.length, PORTFOLIO_NEW_STEPS.length) - 1] ?? "name";
  const stepIndex = PORTFOLIO_NEW_STEPS.indexOf(step);
  const [initial] = useState(() => initialPortfolioDraft(accountId));
  const [draft, setDraft] = useState(initial);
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
          const nextIndex = PORTFOLIO_NEW_STEPS.indexOf(next);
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
          });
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

type Editing = { kind: "add" } | { kind: "import" } | { kind: "allocation"; key: string };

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
  const stepIndex = PORTFOLIO_NEW_STEPS.indexOf(step);
  const stepNames: Record<PortfolioNewStep, string> = {
    name: m.portfolios_new_step_name(),
    stocks: m.portfolios_new_step_stocks(),
    accounts: m.portfolios_new_step_accounts(),
  };
  const progressSteps = PORTFOLIO_NEW_STEPS.map(
    (s, i): StepProgressItem => ({
      key: s,
      label: m.portfolios_new_step_label({ index: i + 1, name: stepNames[s] }),
      state: i < stepIndex ? "done" : "pending",
      // 앞 단계로만 돌아갈 수 있다 (다음 단계는 "다음" 으로).
      disabled: i > stepIndex,
    })
  );

  const total = allocationTotal(draft.allocations);
  const hasStocks = draft.allocations.length > 0;
  // 합계가 100% 를 넘으면 넘어갈 수 없고, 모자라면 한 번 묻는다 (남은 비중은 현금으로 본다).
  const overLimit = step === "stocks" && total > MAX_TOTAL_PERCENT;
  const goNext = () => {
    const nextStep = PORTFOLIO_NEW_STEPS[stepIndex + 1];
    if (nextStep) onStepChange(nextStep);
    else onCreate();
  };
  const next = () => {
    if (step === "stocks" && hasStocks && total < MAX_TOTAL_PERCENT) {
      setConfirmingUnder(true);
      return;
    }
    goNext();
  };
  const nextLabel =
    step === "accounts"
      ? m.portfolios_new_submit()
      : step === "stocks" && !hasStocks
        ? m.portfolios_new_skip()
        : m.common_next();

  return (
    <div className="pb-x6">
      <div className="flex flex-col px-x4 pt-x1">
        <StepProgress
          steps={progressSteps}
          currentIndex={stepIndex}
          onSelect={(i) => {
            const target = PORTFOLIO_NEW_STEPS[i];
            if (target && i < stepIndex) onStepChange(target);
          }}
          ariaLabel={m.portfolios_new_steps_label()}
        />
        <span className="t3-regular text-fg-neutral-subtle tabular-nums">
          {stepIndex + 1}/{PORTFOLIO_NEW_STEPS.length}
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
        <StocksStep
          allocations={draft.allocations}
          onAllocationsChange={(allocations) => onDraftChange({ ...draft, allocations })}
          total={total}
          entryAccountId={entryAccountId}
        />
      )}
      {step === "accounts" && (
        <AccountsStep
          accountIds={draft.accountIds}
          onAccountIdsChange={(accountIds) => onDraftChange({ ...draft, accountIds })}
        />
      )}
      <BottomAction>
        <ActionButton size="large" className="w-full" onClick={next} disabled={overLimit}>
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

function StepHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="px-x4 pt-x4 pb-x4">
      <h2 className="t9-bold">{title}</h2>
      <p className="t4-regular text-fg-neutral-subtle pt-x1">{description}</p>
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
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const defaultName = useMemo(() => nextDefaultName(portfolios), [portfolios]);
  return (
    <>
      <StepHeading
        title={m.portfolios_new_question_name()}
        description={m.portfolios_new_name_description()}
      />
      <div className="px-x4">
        <TextField value={name} onValueChange={({ value }) => onNameChange(value)}>
          <TextFieldInput
            aria-label={m.portfolios_new_name_label()}
            placeholder={defaultName}
            ref={inputRef}
          />
        </TextField>
      </div>
    </>
  );
}

/** 시트가 다루는 모양 (`PortfolioAllocation`) — 아직 id 가 없어 종목 키를 id 로 쓴다. */
const asAllocation = (a: NewAllocation): PortfolioAllocation => ({ ...a, id: stockKey(a) });

function StocksStep({
  allocations,
  onAllocationsChange,
  total,
  entryAccountId,
}: {
  allocations: NewAllocation[];
  onAllocationsChange: (allocations: NewAllocation[]) => void;
  total: number;
  entryAccountId: string | null;
}) {
  useCopyVersion();
  const [editing, setEditing] = useState<Editing | null>(null);
  const rows = useMemo(() => allocations.map(asAllocation), [allocations]);
  const usedKeys = useMemo(() => new Set(allocations.map(stockKey)), [allocations]);
  const remainingPercent = MAX_TOTAL_PERCENT - total;
  const editingRow =
    editing?.kind === "allocation" ? rows.find((r) => r.id === editing.key) : undefined;
  const close = () => setEditing(null);
  const sheetProps = (open: boolean) => ({
    open,
    onOpenChange: (next: boolean) => !next && close(),
  });
  const add = (items: NewAllocation[]) =>
    onAllocationsChange([
      ...allocations,
      ...items.filter((item, i) => {
        const key = stockKey(item);
        return !usedKeys.has(key) && items.findIndex((other) => stockKey(other) === key) === i;
      }),
    ]);

  return (
    <>
      <StepHeading
        title={m.portfolios_new_question_stocks()}
        description={m.portfolios_new_stocks_description()}
      />
      {allocations.length > 0 && (
        <div className="flex items-baseline justify-between gap-x2 px-x4 pb-x2 t3-regular tabular-nums">
          <span className="text-fg-neutral-subtle">
            {m.portfolios_detail_stocks_summary({ count: allocations.length })}{" "}
            <span className={cn(remainingPercent === 0 && "text-fg-positive")}>
              {m.portfolios_detail_stocks_total({ percent: total.toFixed(1) })}
            </span>
          </span>
          {remainingPercent > 0 && (
            <span className="text-fg-warning">
              {m.portfolios_new_stocks_remaining({ percent: remainingPercent.toFixed(1) })}
            </span>
          )}
          {remainingPercent < 0 && (
            <span className="text-fg-critical">
              {m.portfolios_new_stocks_over({ percent: (-remainingPercent).toFixed(1) })}
            </span>
          )}
        </div>
      )}
      {rows.length === 0 ? (
        <>
          <EmptyLine>{m.portfolios_new_stocks_empty()}</EmptyLine>
          {entryAccountId && (
            <FillFromAccount
              accountId={entryAccountId}
              onFill={(items) => onAllocationsChange(items)}
            />
          )}
        </>
      ) : (
        <List>
          {rows.map((row, index) => (
            <Fragment key={row.id}>
              {index > 0 && <ListDivider inset />}
              <ListButtonItem
                title={row.name || row.ticker}
                detail={`${row.market} · ${row.ticker}`}
                suffix={
                  <span className="flex items-center gap-x1">
                    <span className="t5-bold tabular-nums">{row.targetPercent}%</span>
                    <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />
                  </span>
                }
                onClick={() => setEditing({ kind: "allocation", key: row.id })}
              />
            </Fragment>
          ))}
        </List>
      )}
      <div className="flex flex-wrap justify-center gap-x2 pt-x2">
        <ActionButton variant="ghost" size="medium" onClick={() => setEditing({ kind: "add" })}>
          <Icon svg={<IconPlusLine />} />
          {m.portfolios_detail_stocks_add()}
        </ActionButton>
        <ActionButton variant="ghost" size="medium" onClick={() => setEditing({ kind: "import" })}>
          <Icon svg={<IconArrowDownHorizlineLine />} />
          {m.portfolios_detail_stocks_import()}
        </ActionButton>
      </div>

      <AddAllocationFlow
        {...sheetProps(editing?.kind === "add")}
        disabledKeys={usedKeys}
        remainingPercent={remainingPercent}
        onAdd={(stock, targetPercent) =>
          add([{ market: stock.market, ticker: stock.ticker, name: stock.name, targetPercent }])
        }
      />
      <ImportAllocationsSheet
        key={`import-${editing?.kind === "import"}`}
        {...sheetProps(editing?.kind === "import")}
        targetPortfolioId={null}
        existingKeys={usedKeys}
        onImport={(items) =>
          add(
            items.map(({ stock, targetPercent }) => ({
              market: stock.market,
              ticker: stock.ticker,
              name: stock.name,
              targetPercent,
            }))
          )
        }
      />
      {editingRow && (
        <EditAllocationSheet
          key={editingRow.id}
          {...sheetProps(true)}
          allocation={editingRow}
          remainingPercent={remainingPercent}
          onSave={(percent) => {
            const parsed = percent === "" ? 0 : parseNumericString(percent);
            onAllocationsChange(
              allocations.map((a) =>
                stockKey(a) === editingRow.id
                  ? { ...a, targetPercent: Number.isFinite(parsed) ? parsed : 0 }
                  : a
              )
            );
          }}
          onDelete={() =>
            onAllocationsChange(allocations.filter((a) => stockKey(a) !== editingRow.id))
          }
        />
      )}
    </>
  );
}

/** 계좌 상세에서 들어왔을 때 — 그 계좌의 지금 종목·비중(합계 100%)으로 한 번에 채운다. 채울 종목이 없으면 안 보인다. */
function FillFromAccount({
  accountId,
  onFill,
}: {
  accountId: string;
  onFill: (allocations: NewAllocation[]) => void;
}) {
  useCopyVersion();
  const account = useInvestmentStore((s) => s.investments.find((inv) => inv.id === accountId));
  const holdings = useMemo(() => account?.holdings ?? [], [account]);
  const { prices } = useStockPrices(holdings);
  const candidates = useMemo(
    () => (account ? roundedToHundred(candidatesFromAccount(account, prices, new Set())) : []),
    [account, prices]
  );
  if (!account || candidates.length === 0) return null;
  return (
    <div className="flex justify-center px-x4 pb-x2">
      <ActionButton
        variant="neutralWeak"
        size="medium"
        onClick={() =>
          onFill(
            candidates.map(({ stock, targetPercent }) => ({
              market: stock.market,
              ticker: stock.ticker,
              name: stock.name,
              targetPercent,
            }))
          )
        }
      >
        {m.portfolios_new_stocks_fill_from_account({
          account: account.accountName || m.portfolios_detail_accounts_unnamed(),
        })}
      </ActionButton>
    </div>
  );
}

function AccountsStep({
  accountIds,
  onAccountIdsChange,
}: {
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
  const toggle = (id: string) =>
    onAccountIdsChange(picked.has(id) ? accountIds.filter((a) => a !== id) : [...accountIds, id]);

  return (
    <>
      <StepHeading
        title={m.portfolios_new_question_accounts()}
        description={m.portfolios_new_accounts_description()}
      />
      {investments.length === 0 ? (
        <EmptyLine>{m.portfolios_new_accounts_empty()}</EmptyLine>
      ) : (
        <List as="fieldset">
          {investments.map((inv) => {
            // 아직 만들지 않은 포트폴리오라 어느 포트폴리오에 연결된 계좌든 "다른 포트폴리오" 다 — 고르면 옮긴다.
            const other = otherLinkedPortfolio(portfolioByAccount, inv.id, "");
            const otherName = other
              ? other.name || m.portfolios_detail_accounts_other_portfolio()
              : null;
            const moving = otherName !== null && picked.has(inv.id);
            return (
              <ListCheckItem
                key={inv.id}
                title={inv.accountName || m.portfolios_detail_accounts_unnamed()}
                detail={
                  <>
                    <span className="tabular-nums">
                      {numberToKorean(inv.value) || m.common_zero_won()}
                    </span>
                    {otherName !== null && (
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
                onCheckedChange={() => toggle(inv.id)}
              />
            );
          })}
        </List>
      )}
    </>
  );
}
