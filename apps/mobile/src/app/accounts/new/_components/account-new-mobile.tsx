import { Fragment, useEffect, useMemo, useState } from "react";
import {
  IconArrowDownHorizlineLine,
  IconChevronRightLine,
  IconPlusLine,
} from "@karrotmarket/react-monochrome-icon";
import { setLeaveGuard } from "@mobile/app/_stack/stack-control";
import { AddHoldingFlow } from "@mobile/app/accounts/_components/investment-sheets";
import { EditHoldingSheet } from "@mobile/app/accounts/[id]/_components/account-edit-sheets";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { MoneyField } from "@mobile/components/mobile/money-field";
import { StepProgress, type StepProgressItem } from "@mobile/components/mobile/step-progress";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import {
  NEW_ACCOUNT_COUNTRY,
  NEW_ACCOUNT_KINDS,
} from "@mobile/features/investments/types/constants";
import type { StockHolding } from "@mobile/features/investments/types/types";
import {
  accountKindLabel,
  defaultAccountName,
} from "@mobile/features/investments/utils/account-kind";
import { type HoldingSeed, toHoldingSeeds } from "@mobile/features/investments/utils/holding-seeds";
import { stockPriceKey, useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { linkAccountToPortfolio } from "@mobile/features/portfolio/utils/link-account";
import { stocksOutsidePortfolio } from "@mobile/features/portfolio/utils/link-eligibility";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListButtonItem, ListDivider, ListRadioItem } from "@mobile/seed-design/ui/list";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { Snackbar, useSnackbarAdapter } from "@mobile/seed-design/ui/snackbar";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { parseNumericString } from "@mobile/utils/number-format";
import { Icon, List as SeedList } from "@seed-design/react";
import type { AccountKind } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow, useStepFlow } from "@stackflow/react";

/**
 * 투자 계좌 추가 (`/accounts/new`) — 한 단계에 하나만 묻는다: 유형 → 이름 → 종목(선택) → 현금성 자산(선택).
 * 적은 값은 화면이 쥐고 있다가 마지막 "계좌 만들기" 에서 한 번에 저장한다 — 중간에 나가면 아무것도
 * 남지 않는다. 만든 뒤에는 이 화면을 계좌 상세로 바꾼다 (뒤로 가면 들어온 화면).
 */

/** 투자 계좌 추가의 단계. */
export const ACCOUNT_NEW_STEPS = ["kind", "name", "stocks", "cash"] as const;
export type AccountNewStep = (typeof ACCOUNT_NEW_STEPS)[number];

/** 만들기 전에 화면이 쥐는 값. */
export interface AccountDraft {
  kind: AccountKind | null;
  name: string;
  holdings: HoldingSeed[];
  /** 만들면 연결할 포트폴리오 — 포트폴리오에서 들어왔거나 포트폴리오 종목을 가져왔을 때. */
  linkPortfolioId: string | null;
  /** 예수금 (쉼표 포함 입력값). */
  cash: string;
}

const seedKey = (s: Pick<HoldingSeed, "market" | "ticker">) => stockPriceKey(s.market, s.ticker);

/** 처음 상태 — 포트폴리오 계좌 탭에서 들어오면 그 포트폴리오에 연결한다. */
export function initialAccountDraft(portfolioId: string | null): AccountDraft {
  return { kind: null, name: "", holdings: [], linkPortfolioId: portfolioId, cash: "" };
}

/** 처음 상태에서 무엇이든 바꿨는지 — 나갈 때 "그만둘까요?" 를 묻는다. */
export function isAccountDraftChanged(draft: AccountDraft, initial: AccountDraft): boolean {
  return (
    draft.kind !== initial.kind ||
    draft.name.trim() !== "" ||
    draft.holdings.length > 0 ||
    draft.cash !== "" ||
    draft.linkPortfolioId !== initial.linkPortfolioId
  );
}

/**
 * 종목을 바꾼다. 가져온 포트폴리오로 정한 연결은 종목을 다 지우면 푼다 (들어온 포트폴리오의 연결은 그대로).
 */
export function withHoldings(
  draft: AccountDraft,
  holdings: HoldingSeed[],
  entryPortfolioId: string | null
): AccountDraft {
  const linkPortfolioId = holdings.length === 0 ? entryPortfolioId : draft.linkPortfolioId;
  return { ...draft, holdings, linkPortfolioId };
}

/** 이미 있는 종목은 빼고 뒤에 붙인다. */
export function mergeHoldings(current: HoldingSeed[], added: HoldingSeed[]): HoldingSeed[] {
  const used = new Set(current.map(seedKey));
  return [...current, ...added.filter((s) => !used.has(seedKey(s)))];
}

/** 투자 계좌 추가 화면 — 단계(stackflow step)·나가기 확인·만들기. */
export function AccountNewMobile({ portfolioId }: { portfolioId: string | null }) {
  useCopyVersion();
  const addInvestmentWithType = useInvestmentStore((s) => s.addInvestmentWithType);
  const { pop, replace } = useFlow();
  // 단계는 화면 안의 step 이다 — 앱 바·시스템 뒤로가기가 이전 단계로 가고, 적은 값은 그대로 남는다.
  const { steps, isActive } = useActivity();
  const snackbar = useSnackbarAdapter();
  const { pushStep, popStep } = useStepFlow("AccountNew");
  const step = ACCOUNT_NEW_STEPS[Math.min(steps.length, ACCOUNT_NEW_STEPS.length) - 1] ?? "kind";
  const stepIndex = ACCOUNT_NEW_STEPS.indexOf(step);
  const [initial] = useState(() => initialAccountDraft(portfolioId));
  const [draft, setDraft] = useState(initial);
  const [leaving, setLeaving] = useState(false);
  const changed = isAccountDraftChanged(draft, initial);

  // 첫 단계에서 뒤로 갈 때 고른 것이 있으면 닫지 않고 묻는다 (앱 바·시스템 뒤로가기).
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
      <AccountNewForm
        step={step}
        onStepChange={(next) => {
          const nextIndex = ACCOUNT_NEW_STEPS.indexOf(next);
          if (nextIndex > stepIndex) {
            pushStep(portfolioId ? { portfolio: portfolioId } : {});
            return;
          }
          for (let i = stepIndex; i > nextIndex; i--) popStep();
        }}
        draft={draft}
        onDraftChange={setDraft}
        entryPortfolioId={portfolioId}
        onCreate={() => {
          if (!draft.kind) return;
          const cash = parseNumericString(draft.cash);
          const id = addInvestmentWithType(draft.kind, {
            name: draft.name,
            holdings: draft.holdings,
            cashAmount: Number.isFinite(cash) ? cash : 0,
          });
          // 연결할 포트폴리오에 없는 종목이 있으면 연결하지 않는다. 연결하면 빠진 포트폴리오 종목을 0주로 더한다.
          const linkTo = usePortfolioStore
            .getState()
            .portfolios.find((p) => p.id === draft.linkPortfolioId);
          if (linkTo && stocksOutsidePortfolio(draft, linkTo.allocations).length === 0) {
            linkAccountToPortfolio(linkTo.id, id);
          }
          replace("AccountDetail", { id });
          snackbar.create({
            render: () => <Snackbar variant="positive" message={m.accounts_new_created()} />,
          });
        }}
      />
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={m.accounts_new_leave_title()}
        description={m.accounts_new_leave_description()}
        confirmLabel={m.accounts_new_leave_confirm()}
        onConfirm={() => pop()}
      />
    </>
  );
}

/**
 * 투자 계좌 추가 폼. 단계는 화면이 쥐고(`step`·`onStepChange`), 적은 값도 화면이 쥔다(`draft`) — 단계를
 * 오가도 남고, 화면이 나갈 때 바뀐 것을 본다. 위에 진행 칸(포트폴리오 만들기와 같은 모양), 아래에 다음·만들기.
 */
export function AccountNewForm({
  step,
  onStepChange,
  draft,
  onDraftChange,
  onCreate,
  entryPortfolioId = null,
}: {
  step: AccountNewStep;
  onStepChange: (step: AccountNewStep) => void;
  draft: AccountDraft;
  onDraftChange: (draft: AccountDraft) => void;
  onCreate: () => void;
  /** 포트폴리오 계좌 탭에서 들어왔으면 그 포트폴리오 — 만들면 연결한다. */
  entryPortfolioId?: string | null;
}) {
  useCopyVersion();
  const stepIndex = ACCOUNT_NEW_STEPS.indexOf(step);
  const stepNames: Record<AccountNewStep, string> = {
    kind: m.accounts_new_step_kind(),
    name: m.accounts_new_step_name(),
    stocks: m.accounts_new_step_stocks(),
    cash: m.accounts_new_step_cash(),
  };
  const progressSteps = ACCOUNT_NEW_STEPS.map(
    (s, i): StepProgressItem => ({
      key: s,
      label: m.accounts_new_step_label({ index: i + 1, name: stepNames[s] }),
      state: i < stepIndex ? "done" : "pending",
      // 앞 단계로만 돌아갈 수 있다 (다음 단계는 "다음" 으로).
      disabled: i > stepIndex,
    })
  );

  const next = () => {
    const nextStep = ACCOUNT_NEW_STEPS[stepIndex + 1];
    if (nextStep) onStepChange(nextStep);
    else onCreate();
  };
  const nextLabel =
    step === "cash"
      ? m.accounts_new_submit()
      : step === "stocks" && draft.holdings.length === 0
        ? m.accounts_new_skip()
        : m.common_next();

  return (
    <div className="pb-x6">
      <div className="flex flex-col px-x4 pt-x1">
        <StepProgress
          steps={progressSteps}
          currentIndex={stepIndex}
          onSelect={(i) => {
            const target = ACCOUNT_NEW_STEPS[i];
            if (target && i < stepIndex) onStepChange(target);
          }}
          ariaLabel={m.accounts_new_steps_label()}
        />
        <span className="t3-regular text-fg-neutral-subtle tabular-nums">
          {stepIndex + 1}/{ACCOUNT_NEW_STEPS.length}
        </span>
      </div>
      {step === "kind" && (
        <KindStep kind={draft.kind} onKindChange={(kind) => onDraftChange({ ...draft, kind })} />
      )}
      {step === "name" && draft.kind && (
        <NameStep
          kind={draft.kind}
          name={draft.name}
          onNameChange={(name) => onDraftChange({ ...draft, name })}
        />
      )}
      {step === "stocks" && (
        <StocksStep
          holdings={draft.holdings}
          linkPortfolioId={draft.linkPortfolioId}
          onHoldingsChange={(holdings, importedFromPortfolio) => {
            const updated = withHoldings(draft, holdings, entryPortfolioId);
            onDraftChange(
              // 들어온 포트폴리오가 없을 때만 가져온 포트폴리오에 연결한다.
              importedFromPortfolio && !entryPortfolioId
                ? { ...updated, linkPortfolioId: importedFromPortfolio }
                : updated
            );
          }}
        />
      )}
      {step === "cash" && (
        <CashStep cash={draft.cash} onCashChange={(cash) => onDraftChange({ ...draft, cash })} />
      )}
      <BottomAction>
        <ActionButton
          size="large"
          className="w-full"
          onClick={next}
          disabled={step === "kind" && draft.kind === null}
        >
          {nextLabel}
        </ActionButton>
      </BottomAction>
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

function KindStep({
  kind,
  onKindChange,
}: {
  kind: AccountKind | null;
  onKindChange: (kind: AccountKind) => void;
}) {
  useCopyVersion();
  return (
    <>
      <StepHeading
        title={m.accounts_new_question_kind()}
        description={m.accounts_new_kind_description()}
      />
      <List asChild>
        <SeedList.RadioRoot
          value={kind ?? ""}
          onValueChange={(value) => onKindChange(value as AccountKind)}
          aria-label={m.accounts_new_step_kind()}
        >
          {NEW_ACCOUNT_KINDS.map((option) => (
            <ListRadioItem
              key={option}
              value={option}
              title={accountKindLabel(NEW_ACCOUNT_COUNTRY, option)}
              suffix={<Radiomark tone="neutral" size="large" />}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
    </>
  );
}

function NameStep({
  kind,
  name,
  onNameChange,
}: {
  kind: AccountKind;
  name: string;
  onNameChange: (name: string) => void;
}) {
  useCopyVersion();
  const accountCount = useInvestmentStore((s) => s.investments.length);
  return (
    <>
      <StepHeading
        title={m.accounts_new_question_name()}
        description={m.accounts_new_name_description()}
      />
      <div className="px-x4">
        <TextField value={name} onValueChange={({ value }) => onNameChange(value)}>
          <TextFieldInput
            aria-label={m.accounts_new_name_label()}
            placeholder={defaultAccountName(NEW_ACCOUNT_COUNTRY, kind, accountCount + 1)}
            // 단계는 화면 안에서 바뀌어 이미 들어온 화면이라 바로 커서를 둔다.
            autoFocus
          />
        </TextField>
      </div>
    </>
  );
}

type Editing = { kind: "add" } | { kind: "import" } | { kind: "holding"; key: string };

/** 시트가 다루는 모양 (`StockHolding`) — 아직 id 가 없어 종목 키를 id 로 쓴다. */
const asHolding = (s: HoldingSeed): StockHolding => ({ ...s, id: seedKey(s) });

function StocksStep({
  holdings,
  linkPortfolioId,
  onHoldingsChange,
}: {
  holdings: HoldingSeed[];
  linkPortfolioId: string | null;
  /** `importedFromPortfolio` — 포트폴리오 종목을 가져왔으면 그 포트폴리오. */
  onHoldingsChange: (holdings: HoldingSeed[], importedFromPortfolio?: string) => void;
}) {
  useCopyVersion();
  const [editing, setEditing] = useState<Editing | null>(null);
  const rows = useMemo(() => holdings.map(asHolding), [holdings]);
  const usedKeys = useMemo(() => new Set(holdings.map(seedKey)), [holdings]);
  const { prices } = useStockPrices(rows);
  const linkPortfolio = usePortfolioStore((s) =>
    linkPortfolioId ? s.portfolios.find((p) => p.id === linkPortfolioId) : undefined
  );
  const sources = useImportSources();
  const editingRow = editing?.kind === "holding" ? rows.find((r) => r.id === editing.key) : null;
  const close = () => setEditing(null);

  return (
    <>
      <StepHeading
        title={m.accounts_new_question_stocks()}
        description={m.accounts_new_stocks_description()}
      />
      {linkPortfolio && (
        <p className="t3-regular text-fg-neutral-subtle px-x4 pb-x2">
          {/* 포트폴리오에 없는 종목을 가진 계좌는 연결하지 않는다 (포트폴리오 종목 ⊇ 계좌 종목). */}
          {stocksOutsidePortfolio({ holdings }, linkPortfolio.allocations).length > 0
            ? m.accounts_new_stocks_link_blocked({ portfolio: linkPortfolio.name })
            : m.accounts_new_stocks_link_notice({ portfolio: linkPortfolio.name })}
        </p>
      )}
      {rows.length === 0 ? (
        <EmptyLine>{m.accounts_new_stocks_empty()}</EmptyLine>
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
                    {row.quantity > 0 ? (
                      <span className="t5-bold tabular-nums">
                        {m.accounts_new_stocks_quantity({
                          quantity: row.quantity.toLocaleString(),
                        })}
                      </span>
                    ) : (
                      // 가져온 종목은 수량이 0 이다 — 적어야 할 것을 놓치지 않게.
                      <span className="t4-regular text-fg-warning">
                        {m.accounts_new_stocks_quantity_missing()}
                      </span>
                    )}
                    <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />
                  </span>
                }
                onClick={() => setEditing({ kind: "holding", key: row.id })}
              />
            </Fragment>
          ))}
        </List>
      )}
      <div className="flex flex-wrap justify-center gap-x2 pt-x2">
        <ActionButton variant="ghost" size="medium" onClick={() => setEditing({ kind: "add" })}>
          <Icon svg={<IconPlusLine />} />
          {m.accounts_new_stocks_add()}
        </ActionButton>
        {sources.length > 0 && (
          <ActionButton
            variant="ghost"
            size="medium"
            onClick={() => setEditing({ kind: "import" })}
          >
            <Icon svg={<IconArrowDownHorizlineLine />} />
            {m.accounts_new_stocks_import()}
          </ActionButton>
        )}
      </div>

      <AddHoldingFlow
        open={editing?.kind === "add"}
        onOpenChange={(open) => !open && close()}
        existingHoldingKeys={usedKeys}
        onAdd={(stock, quantity) =>
          onHoldingsChange(
            mergeHoldings(holdings, [
              { market: stock.market, ticker: stock.ticker, name: stock.name, quantity },
            ])
          )
        }
      />
      <ImportHoldingsSheet
        open={editing?.kind === "import"}
        onOpenChange={(open) => !open && close()}
        sources={sources}
        onImport={(seeds, portfolioId) =>
          onHoldingsChange(mergeHoldings(holdings, seeds), portfolioId)
        }
      />
      {editingRow && (
        <EditHoldingSheet
          key={editingRow.id}
          open
          onOpenChange={(open) => !open && close()}
          holding={editingRow}
          price={prices.get(editingRow.id)?.close ?? null}
          onSave={(quantity) => {
            const parsed = quantity === "" ? 0 : parseNumericString(quantity);
            onHoldingsChange(
              holdings.map((s) =>
                seedKey(s) === editingRow.id
                  ? { ...s, quantity: Number.isFinite(parsed) ? parsed : 0 }
                  : s
              )
            );
          }}
          onDelete={() => onHoldingsChange(holdings.filter((s) => seedKey(s) !== editingRow.id))}
        />
      )}
    </>
  );
}

type ImportSource = { kind: "portfolio" | "account"; id: string; seeds: HoldingSeed[] };

/** 종목을 가져올 수 있는 곳 — 종목이 있는 포트폴리오와 계좌. */
function useImportSources(): ImportSource[] {
  const investments = useInvestmentStore((s) => s.investments);
  const portfolios = usePortfolioStore((s) => s.portfolios);
  return useMemo(
    () => [
      ...portfolios
        .map(
          (p): ImportSource => ({
            kind: "portfolio",
            id: p.id,
            seeds: toHoldingSeeds(p.allocations),
          })
        )
        .filter((s) => s.seeds.length > 0),
      ...investments
        .map(
          (inv): ImportSource => ({
            kind: "account",
            id: inv.id,
            seeds: toHoldingSeeds(inv.holdings ?? []),
          })
        )
        .filter((s) => s.seeds.length > 0),
    ],
    [investments, portfolios]
  );
}

function SourceHeader({ children }: { children: string }) {
  return <p className="t3-bold text-fg-neutral-subtle px-x4 pt-x4 pb-x1">{children}</p>;
}

/** 포트폴리오·다른 계좌의 종목을 수량 0 으로 가져오는 시트. 포트폴리오에서 가져오면 그 포트폴리오에 연결한다. */
function ImportHoldingsSheet({
  open,
  onOpenChange,
  sources,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sources: ImportSource[];
  onImport: (seeds: HoldingSeed[], portfolioId?: string) => void;
}) {
  useCopyVersion();
  const investments = useInvestmentStore((s) => s.investments);
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const portfolioSources = sources.filter((s) => s.kind === "portfolio");
  const accountSources = sources.filter((s) => s.kind === "account");
  const pick = (seeds: HoldingSeed[], portfolioId?: string) => {
    onImport(seeds, portfolioId);
    onOpenChange(false);
  };

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent
        title={m.accounts_new_import_title()}
        description={m.accounts_new_import_description()}
        showHandle
      >
        <BottomSheetBody>
          {portfolioSources.length > 0 && (
            <>
              <SourceHeader>{m.accounts_new_import_from_portfolio()}</SourceHeader>
              <List>
                {portfolioSources.map(({ id, seeds }) => {
                  const portfolio = portfolios.find((p) => p.id === id);
                  if (!portfolio) return null;
                  return (
                    <ListButtonItem
                      key={id}
                      prefix={<PortfolioPlantAvatar portfolio={portfolio} size={28} />}
                      title={portfolio.name}
                      detail={m.accounts_new_import_from_portfolio_detail({ count: seeds.length })}
                      onClick={() => pick(seeds, id)}
                    />
                  );
                })}
              </List>
            </>
          )}
          {accountSources.length > 0 && (
            <>
              <SourceHeader>{m.accounts_new_import_from_account()}</SourceHeader>
              <List>
                {accountSources.map(({ id, seeds }) => {
                  const inv = investments.find((i) => i.id === id);
                  if (!inv) return null;
                  return (
                    <ListButtonItem
                      key={id}
                      title={inv.accountName}
                      detail={m.accounts_new_import_from_account_detail({
                        count: seeds.length,
                        kind: accountKindLabel(inv.country, inv.accountKind),
                      })}
                      onClick={() => pick(seeds)}
                    />
                  );
                })}
              </List>
            </>
          )}
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

function CashStep({ cash, onCashChange }: { cash: string; onCashChange: (cash: string) => void }) {
  useCopyVersion();
  return (
    <>
      <StepHeading
        title={m.accounts_new_question_cash()}
        description={m.accounts_new_cash_description()}
      />
      <div className="px-x4">
        <MoneyField
          ariaLabel={m.accounts_new_step_cash()}
          value={cash}
          onValueChange={onCashChange}
          autoFocus
        />
      </div>
    </>
  );
}
