import { type CSSProperties, Fragment, useEffect, useMemo, useState } from "react";
import {
  IconArrowDownHorizlineLine,
  IconPlusLine,
  IconXmarkLine,
} from "@karrotmarket/react-monochrome-icon";
import { setLeaveGuard } from "@mobile/app/_stack/stack-control";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { formatMoneyDraft } from "@mobile/components/mobile/input-format";
import { MoneyField } from "@mobile/components/mobile/money-field";
import { StepProgress, type StepProgressItem } from "@mobile/components/mobile/step-progress";
import { StockSearchSheet } from "@mobile/features/investments/components/stock-search-sheet";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import {
  NEW_ACCOUNT_COUNTRY,
  NEW_ACCOUNT_KINDS,
} from "@mobile/features/investments/types/constants";
import {
  accountKindLabel,
  defaultAccountName,
} from "@mobile/features/investments/utils/account-kind";
import { type HoldingSeed, toHoldingSeeds } from "@mobile/features/investments/utils/holding-seeds";
import { stockPriceKey } from "@mobile/features/investments/utils/use-stock-prices";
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
import {
  List,
  ListButtonItem,
  ListDivider,
  ListItem,
  ListRadioItem,
} from "@mobile/seed-design/ui/list";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { SegmentedControl, SegmentedControlItem } from "@mobile/seed-design/ui/segmented-control";
import { Snackbar, useSnackbarAdapter } from "@mobile/seed-design/ui/snackbar";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { parseNumericString } from "@mobile/utils/number-format";
import { Icon, List as SeedList } from "@seed-design/react";
import type { AccountKind } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { useActivity, useFlow, useStepFlow } from "@stackflow/react";

/**
 * 투자 계좌 만들기 (`/accounts/new`) — 한 단계에 하나만 묻는다: 유형 → 이름 → 종목(선택) → 현금성 자산(선택).
 * 적은 값은 화면이 쥐고 있다가 마지막 "계좌 만들기" 에서 한 번에 저장한다 — 중간에 나가면 아무것도
 * 남지 않는다. 만든 뒤에는 이 화면을 계좌 상세로 바꾼다 (뒤로 가면 들어온 화면).
 */

/** 투자 계좌 만들기의 단계. 종목 고르기와 수량 적기를 나눈다. */
export const ACCOUNT_NEW_STEPS = ["kind", "name", "stocks", "quantity", "cash"] as const;
export type AccountNewStep = (typeof ACCOUNT_NEW_STEPS)[number];

/**
 * 이번 계좌의 단계 — 종목이 없으면 수량 단계를 뺀다. 종목은 종목 단계에서만 바뀌어, 그 뒤 단계에서는
 * 목록이 그대로다 (stackflow step 수로 지금 단계를 찾는다).
 */
export function accountNewSteps(hasHoldings: boolean): AccountNewStep[] {
  return ACCOUNT_NEW_STEPS.filter((s) => hasHoldings || s !== "quantity");
}

/**
 * 종목을 넣는 길 — 포트폴리오에서 가져오면 그 종목이 들어오고 만들 때 그 포트폴리오에 연결한다.
 * 직접 추가(검색·다른 계좌에서 가져오기)는 연결하지 않는다.
 */
export type StocksSource = "portfolio" | "direct";

/** 만들기 전에 화면이 쥐는 값. 두 길의 종목을 따로 쥐어 길을 바꿔도 적은 것이 남는다. */
export interface AccountDraft {
  kind: AccountKind | null;
  name: string;
  source: StocksSource;
  /** 포트폴리오에서 가져오기로 고른 포트폴리오 — 만들면 연결한다. */
  portfolioId: string | null;
  portfolioHoldings: HoldingSeed[];
  directHoldings: HoldingSeed[];
  /** 예수금 (쉼표 포함 입력값). */
  cash: string;
}

/** 포트폴리오와 그 종목 (수량 0). */
export interface PortfolioPick {
  id: string;
  holdings: HoldingSeed[];
}

const seedKey = (s: Pick<HoldingSeed, "market" | "ticker">) => stockPriceKey(s.market, s.ticker);

/**
 * 처음 상태 — 포트폴리오 계좌 탭에서 들어오면 그 포트폴리오를 골라 둔다.
 * 그 밖에는 가져올 포트폴리오가 있으면 포트폴리오에서 가져오기, 없으면 직접 추가로 시작한다.
 */
export function initialAccountDraft(
  entry: PortfolioPick | null,
  source: StocksSource = entry ? "portfolio" : "direct"
): AccountDraft {
  return {
    kind: null,
    name: "",
    source,
    portfolioId: entry?.id ?? null,
    portfolioHoldings: entry?.holdings ?? [],
    directHoldings: [],
    cash: "",
  };
}

/** 고른 길의 종목 — 만들 때 이것만 넣는다. */
export function draftHoldings(draft: AccountDraft): HoldingSeed[] {
  return draft.source === "portfolio" ? draft.portfolioHoldings : draft.directHoldings;
}

/** 만들면 연결할 포트폴리오 — 포트폴리오에서 가져오기로 골랐을 때만. */
export function draftLinkPortfolioId(draft: AccountDraft): string | null {
  return draft.source === "portfolio" ? draft.portfolioId : null;
}

/** 처음 상태에서 무엇이든 바꿨는지 — 나갈 때 "그만둘까요?" 를 묻는다. 길만 바꾼 것은 세지 않는다. */
export function isAccountDraftChanged(draft: AccountDraft, initial: AccountDraft): boolean {
  return (
    draft.kind !== initial.kind ||
    draft.name.trim() !== "" ||
    draft.cash !== "" ||
    draft.portfolioId !== initial.portfolioId ||
    draft.portfolioHoldings !== initial.portfolioHoldings ||
    draft.directHoldings.length > 0
  );
}

/** 포트폴리오를 고른다 — 그 종목을 넣고, 앞서 고른 포트폴리오에서 적은 같은 종목의 수량은 그대로 둔다. */
export function pickPortfolio(draft: AccountDraft, pick: PortfolioPick): AccountDraft {
  if (pick.id === draft.portfolioId) return draft;
  const entered = new Map(draft.portfolioHoldings.map((s) => [seedKey(s), s.quantity]));
  return {
    ...draft,
    portfolioId: pick.id,
    portfolioHoldings: pick.holdings.map((s) => ({
      ...s,
      quantity: entered.get(seedKey(s)) ?? s.quantity,
    })),
  };
}

/** 이미 있는 종목은 빼고 뒤에 붙인다. */
export function mergeHoldings(current: HoldingSeed[], added: HoldingSeed[]): HoldingSeed[] {
  const used = new Set(current.map(seedKey));
  return [...current, ...added.filter((s) => !used.has(seedKey(s)))];
}

/** 투자 계좌 만들기 화면 — 단계(stackflow step)·나가기 확인·만들기. */
export function AccountNewMobile({ portfolioId }: { portfolioId: string | null }) {
  useCopyVersion();
  const addInvestmentWithType = useInvestmentStore((s) => s.addInvestmentWithType);
  const { pop, replace } = useFlow();
  // 단계는 화면 안의 step 이다 — 앱 바·시스템 뒤로가기가 이전 단계로 가고, 적은 값은 그대로 남는다.
  const { steps, isActive } = useActivity();
  const snackbar = useSnackbarAdapter();
  const { pushStep, popStep } = useStepFlow("AccountNew");
  const portfolioPicks = usePortfolioPicks();
  const [initial] = useState(() =>
    initialAccountDraft(
      portfolioPicks.find((p) => p.id === portfolioId) ?? null,
      portfolioPicks.length > 0 ? "portfolio" : "direct"
    )
  );
  const [draft, setDraft] = useState(initial);
  const [leaving, setLeaving] = useState(false);
  const changed = isAccountDraftChanged(draft, initial);
  const stepList = accountNewSteps(draftHoldings(draft).length > 0);
  const step = stepList[Math.min(steps.length, stepList.length) - 1] ?? "kind";
  const stepIndex = stepList.indexOf(step);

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
          const nextIndex = stepList.indexOf(next);
          if (nextIndex > stepIndex) {
            pushStep(portfolioId ? { portfolio: portfolioId } : {});
            return;
          }
          for (let i = stepIndex; i > nextIndex; i--) popStep();
        }}
        draft={draft}
        onDraftChange={setDraft}
        onCreate={() => {
          if (!draft.kind) return;
          const cash = parseNumericString(draft.cash);
          const holdings = draftHoldings(draft);
          const id = addInvestmentWithType(draft.kind, {
            name: draft.name,
            holdings,
            cashAmount: Number.isFinite(cash) ? cash : 0,
          });
          // 포트폴리오에서 가져온 종목만 있으니 늘 연결된다 — 그 사이 포트폴리오가 바뀌었을 때만 건너뛴다.
          // 연결하면 빠진 포트폴리오 종목을 0주로 더한다.
          const linkTo = usePortfolioStore
            .getState()
            .portfolios.find((p) => p.id === draftLinkPortfolioId(draft));
          if (linkTo && stocksOutsidePortfolio({ holdings }, linkTo.allocations).length === 0) {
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
 * 투자 계좌 만들기 폼. 단계는 화면이 쥐고(`step`·`onStepChange`), 적은 값도 화면이 쥔다(`draft`) — 단계를
 * 오가도 남고, 화면이 나갈 때 바뀐 것을 본다. 위에 진행 칸(포트폴리오 만들기와 같은 모양), 아래에 다음·만들기.
 */
export function AccountNewForm({
  step,
  onStepChange,
  draft,
  onDraftChange,
  onCreate,
}: {
  step: AccountNewStep;
  onStepChange: (step: AccountNewStep) => void;
  draft: AccountDraft;
  onDraftChange: (draft: AccountDraft) => void;
  onCreate: () => void;
}) {
  useCopyVersion();
  const holdings = draftHoldings(draft);
  const stepList = accountNewSteps(holdings.length > 0);
  const stepIndex = stepList.indexOf(step);
  const stepNames: Record<AccountNewStep, string> = {
    kind: m.accounts_new_step_kind(),
    name: m.accounts_new_step_name(),
    stocks: m.accounts_new_step_stocks(),
    quantity: m.accounts_new_step_quantity(),
    cash: m.accounts_new_step_cash(),
  };
  const progressSteps = stepList.map(
    (s, i): StepProgressItem => ({
      key: s,
      label: m.accounts_new_step_label({ index: i + 1, name: stepNames[s] }),
      state: i < stepIndex ? "done" : "pending",
      // 앞 단계로만 돌아갈 수 있다 (다음 단계는 "다음" 으로).
      disabled: i > stepIndex,
    })
  );

  const next = () => {
    const nextStep = stepList[stepIndex + 1];
    if (nextStep) onStepChange(nextStep);
    else onCreate();
  };
  const nextLabel =
    step === "cash"
      ? m.accounts_new_submit()
      : step === "stocks" && holdings.length === 0
        ? m.accounts_new_skip()
        : m.common_next();

  return (
    <div className="pb-x6">
      <div className="flex flex-col px-x4 pt-x1">
        <StepProgress
          steps={progressSteps}
          currentIndex={stepIndex}
          onSelect={(i) => {
            const target = stepList[i];
            if (target && i < stepIndex) onStepChange(target);
          }}
          ariaLabel={m.accounts_new_steps_label()}
        />
        <span className="t3-regular text-fg-neutral-subtle tabular-nums">
          {stepIndex + 1}/{stepList.length}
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
      {step === "stocks" && <StocksStep draft={draft} onDraftChange={onDraftChange} />}
      {step === "quantity" && (
        <QuantityStep
          holdings={holdings}
          onHoldingsChange={(next) =>
            onDraftChange(
              draft.source === "portfolio"
                ? { ...draft, portfolioHoldings: next }
                : { ...draft, directHoldings: next }
            )
          }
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

/** 종목 단계 — 포트폴리오에서 가져오기 / 직접 추가 중 하나를 고른다 (가져올 포트폴리오가 없으면 직접 추가만). */
function StocksStep({
  draft,
  onDraftChange,
}: {
  draft: AccountDraft;
  onDraftChange: (draft: AccountDraft) => void;
}) {
  useCopyVersion();
  const portfolioPicks = usePortfolioPicks();
  const canPickPortfolio = portfolioPicks.length > 0;

  return (
    <>
      <StepHeading
        title={m.accounts_new_question_stocks()}
        description={m.accounts_new_stocks_description()}
      />
      {canPickPortfolio && (
        <div className="px-x4 pb-x2">
          <SegmentedControl
            aria-label={m.accounts_new_source_label()}
            value={draft.source}
            onValueChange={(value) => onDraftChange({ ...draft, source: value as StocksSource })}
            className="w-full"
          >
            <SegmentedControlItem value="portfolio">
              {m.accounts_new_source_portfolio()}
            </SegmentedControlItem>
            <SegmentedControlItem value="direct">
              {m.accounts_new_source_direct()}
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
      )}
      {canPickPortfolio && draft.source === "portfolio" ? (
        <PortfolioStocks draft={draft} picks={portfolioPicks} onDraftChange={onDraftChange} />
      ) : (
        <DirectStocks
          holdings={draft.directHoldings}
          onHoldingsChange={(directHoldings) => onDraftChange({ ...draft, directHoldings })}
        />
      )}
    </>
  );
}

/** 포트폴리오에서 가져오기 — 포트폴리오를 고르면 그 종목이 들어오고, 수량만 적는다 (만들면 연결). */
function PortfolioStocks({
  draft,
  picks,
  onDraftChange,
}: {
  draft: AccountDraft;
  picks: PortfolioPick[];
  onDraftChange: (draft: AccountDraft) => void;
}) {
  useCopyVersion();
  const portfolios = usePortfolioStore((s) => s.portfolios);
  return (
    <>
      <p className="t3-regular text-fg-neutral-subtle px-x4 pb-x2">
        {m.accounts_new_source_portfolio_hint()}
      </p>
      <List asChild>
        <SeedList.RadioRoot
          value={draft.portfolioId ?? ""}
          onValueChange={(id) => {
            const pick = picks.find((p) => p.id === id);
            if (pick) onDraftChange(pickPortfolio(draft, pick));
          }}
          aria-label={m.accounts_new_source_portfolio()}
        >
          {picks.map((pick) => {
            const portfolio = portfolios.find((p) => p.id === pick.id);
            if (!portfolio) return null;
            return (
              <ListRadioItem
                key={pick.id}
                value={pick.id}
                prefix={<PortfolioPlantAvatar portfolio={portfolio} size={28} />}
                title={portfolio.name}
                detail={m.accounts_new_source_portfolio_detail({ count: pick.holdings.length })}
                suffix={<Radiomark tone="neutral" size="large" />}
              />
            );
          })}
        </SeedList.RadioRoot>
      </List>
    </>
  );
}

type Opened = "search" | "import";

/** 직접 추가 — 검색해 하나씩 넣거나 다른 계좌의 종목을 가져온다. 포트폴리오에는 연결하지 않는다. */
function DirectStocks({
  holdings,
  onHoldingsChange,
}: {
  holdings: HoldingSeed[];
  onHoldingsChange: (holdings: HoldingSeed[]) => void;
}) {
  useCopyVersion();
  const [opened, setOpened] = useState<Opened | null>(null);
  const usedKeys = useMemo(() => new Set(holdings.map(seedKey)), [holdings]);
  const accountSources = useAccountSources();
  const close = () => setOpened(null);

  return (
    <>
      {holdings.length === 0 ? (
        <EmptyLine>{m.accounts_new_stocks_empty()}</EmptyLine>
      ) : (
        <List>
          {holdings.map((seed, index) => {
            const name = seed.name || seed.ticker;
            return (
              <Fragment key={seedKey(seed)}>
                {index > 0 && <ListDivider inset />}
                <ListItem
                  alignItems="center"
                  title={name}
                  detail={`${seed.market} · ${seed.ticker}`}
                  suffix={
                    <ActionButton
                      variant="ghost"
                      size="small"
                      layout="iconOnly"
                      aria-label={m.accounts_new_stocks_remove_label({ name })}
                      onClick={() =>
                        onHoldingsChange(holdings.filter((s) => seedKey(s) !== seedKey(seed)))
                      }
                    >
                      <Icon svg={<IconXmarkLine />} />
                    </ActionButton>
                  }
                />
              </Fragment>
            );
          })}
        </List>
      )}
      <div className="flex flex-wrap justify-center gap-x2 pt-x2">
        <ActionButton variant="ghost" size="medium" onClick={() => setOpened("search")}>
          <Icon svg={<IconPlusLine />} />
          {m.accounts_new_stocks_add()}
        </ActionButton>
        {accountSources.length > 0 && (
          <ActionButton variant="ghost" size="medium" onClick={() => setOpened("import")}>
            <Icon svg={<IconArrowDownHorizlineLine />} />
            {m.accounts_new_stocks_import()}
          </ActionButton>
        )}
      </div>

      <StockSearchSheet
        open={opened === "search"}
        onOpenChange={(open) => !open && close()}
        disabledKeys={usedKeys}
        title={m.accounts_add_holding_title()}
        onSelect={(stock) =>
          onHoldingsChange(
            mergeHoldings(holdings, [
              { market: stock.market, ticker: stock.ticker, name: stock.name, quantity: 0 },
            ])
          )
        }
      />
      <ImportHoldingsSheet
        open={opened === "import"}
        onOpenChange={(open) => !open && close()}
        sources={accountSources}
        onImport={(seeds) => onHoldingsChange(mergeHoldings(holdings, seeds))}
      />
    </>
  );
}

// 수량 칸: "1,000,000" 과 "주" 가 들어가는 너비 (SEED 크기 토큰은 x16 까지라 둘을 더한다 — 비중 칸과 같다).
const QUANTITY_FIELD_STYLE: CSSProperties = {
  width: "calc(var(--seed-dimension-x16) + var(--seed-dimension-x6))",
};

const toQuantityDraft = (quantity: number) => (quantity > 0 ? quantity.toLocaleString() : "");

/** 수량 단계 — 고른 종목마다 칸에 바로 적는다. 비우면 0주. */
function QuantityStep({
  holdings,
  onHoldingsChange,
}: {
  holdings: HoldingSeed[];
  onHoldingsChange: (holdings: HoldingSeed[]) => void;
}) {
  useCopyVersion();
  // 적는 중인 글자는 여기서 쥔다 (단계를 오가면 숫자에서 다시 만든다).
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(holdings.map((s) => [seedKey(s), toQuantityDraft(s.quantity)]))
  );

  const change = (key: string, raw: string) => {
    const draft = formatMoneyDraft(raw);
    setDrafts({ ...drafts, [key]: draft });
    const parsed = draft === "" ? 0 : parseNumericString(draft);
    onHoldingsChange(
      holdings.map((s) =>
        seedKey(s) === key ? { ...s, quantity: Number.isFinite(parsed) ? parsed : 0 } : s
      )
    );
  };

  return (
    <>
      <StepHeading
        title={m.accounts_new_question_quantity()}
        description={m.accounts_new_quantity_description()}
      />
      <List>
        {holdings.map((seed, index) => {
          const key = seedKey(seed);
          const name = seed.name || seed.ticker;
          return (
            <Fragment key={key}>
              {index > 0 && <ListDivider inset />}
              <ListItem
                alignItems="center"
                title={name}
                detail={`${seed.market} · ${seed.ticker}`}
                suffix={
                  <TextField
                    style={QUANTITY_FIELD_STYLE}
                    value={drafts[key] ?? toQuantityDraft(seed.quantity)}
                    onValueChange={({ value }) => change(key, value)}
                    suffix={m.accounts_add_holding_quantity_unit()}
                  >
                    <TextFieldInput
                      inputMode="numeric"
                      placeholder="0"
                      className="text-right tabular-nums"
                      aria-label={m.accounts_new_quantity_input_label({ name })}
                    />
                  </TextField>
                }
              />
            </Fragment>
          );
        })}
      </List>
    </>
  );
}

/** 종목을 가져올 수 있는 포트폴리오 — 종목이 있는 것만. */
function usePortfolioPicks(): PortfolioPick[] {
  const portfolios = usePortfolioStore((s) => s.portfolios);
  return useMemo(
    () =>
      portfolios
        .map((p): PortfolioPick => ({ id: p.id, holdings: toHoldingSeeds(p.allocations) }))
        .filter((p) => p.holdings.length > 0),
    [portfolios]
  );
}

type AccountSource = { id: string; seeds: HoldingSeed[] };

/** 종목을 가져올 수 있는 계좌 — 종목이 있는 것만. */
function useAccountSources(): AccountSource[] {
  const investments = useInvestmentStore((s) => s.investments);
  return useMemo(
    () =>
      investments
        .map((inv): AccountSource => ({ id: inv.id, seeds: toHoldingSeeds(inv.holdings ?? []) }))
        .filter((s) => s.seeds.length > 0),
    [investments]
  );
}

/** 다른 계좌의 종목을 수량 0 으로 가져오는 시트. */
function ImportHoldingsSheet({
  open,
  onOpenChange,
  sources,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sources: AccountSource[];
  onImport: (seeds: HoldingSeed[]) => void;
}) {
  useCopyVersion();
  const investments = useInvestmentStore((s) => s.investments);

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent
        title={m.accounts_new_import_title()}
        description={m.accounts_new_import_description()}
        showHandle
      >
        <BottomSheetBody>
          <List>
            {sources.map(({ id, seeds }) => {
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
                  onClick={() => {
                    onImport(seeds);
                    onOpenChange(false);
                  }}
                />
              );
            })}
          </List>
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
