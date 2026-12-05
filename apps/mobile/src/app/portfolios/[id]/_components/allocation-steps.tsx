import { Fragment, useMemo, useState } from "react";
import {
  IconArrowDownHorizlineLine,
  IconPlusLine,
  IconXmarkLine,
} from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import type { NewAllocation } from "@mobile/features/portfolio/stores/portfolio-store";
import {
  candidatesFromAccount,
  roundedToHundred,
} from "@mobile/features/portfolio/utils/allocation-import-candidates";
import { splitEvenly } from "@mobile/features/portfolio/utils/split-evenly";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListDivider, ListItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { AddAllocationFlow } from "./allocation-sheets";
import { AllocationWeightsEditor, type WeightRow, weightTotal } from "./allocation-weights-editor";
import { ImportAllocationsSheet } from "./import-allocations-sheet";

/*
 * 종목 고르기 · 비중 정하기 단계 — 포트폴리오 만들기와 포트폴리오 상세의 "종목 추가"·"비중 수정" 화면이
 * 같이 쓴다. 비중 id 가 없는 모양(`NewAllocation`, 종목 키로 알아본다)을 다루고, 저장은 화면이 한다.
 */

export const stockKey = (a: Pick<NewAllocation, "market" | "ticker">) => `${a.market}:${a.ticker}`;

/** 비중 합계 (0.1% 단위). */
export const allocationTotal = (allocations: NewAllocation[]) =>
  weightTotal(allocations.map((a) => a.targetPercent || 0));

/** 비중 단계에 들어갈 때 — 아직 아무 비중도 없으면 똑같이 나눠 둔다 (가져온 비중은 그대로). */
export function withStartingWeights(allocations: NewAllocation[]): NewAllocation[] {
  if (allocations.some((a) => a.targetPercent > 0)) return allocations;
  const percents = splitEvenly(allocations.length);
  return allocations.map((a, i) => ({ ...a, targetPercent: percents[i] ?? 0 }));
}

export function StepHeading({ title, description }: { title: string; description?: string }) {
  return (
    <div className="px-x4 pt-x4 pb-x4">
      <h2 className="t9-bold">{title}</h2>
      {description && <p className="t4-regular text-fg-neutral-subtle pt-x1">{description}</p>}
    </div>
  );
}

const NO_KEYS: ReadonlySet<string> = new Set();

export function AllocationPickStep({
  allocations,
  onAllocationsChange,
  entryAccountId,
  portfolioId = null,
  lockedKeys = NO_KEYS,
}: {
  allocations: NewAllocation[];
  onAllocationsChange: (allocations: NewAllocation[]) => void;
  /** 계좌 상세에서 들어왔으면 그 계좌 — 비어 있을 때 그 계좌 종목으로 채울 수 있다. */
  entryAccountId: string | null;
  /** 이미 있는 포트폴리오에 종목을 더할 때 그 포트폴리오 (가져오기 출처에서 뺀다). 만들기면 null. */
  portfolioId?: string | null;
  /** 뺄 수 없는 종목 (`stockKey`) — 연결된 계좌가 있는 포트폴리오에 이미 담긴 종목. */
  lockedKeys?: ReadonlySet<string>;
}) {
  useCopyVersion();
  const [adding, setAdding] = useState<"search" | "import" | null>(null);
  const usedKeys = useMemo(() => new Set(allocations.map(stockKey)), [allocations]);
  const sheetProps = (open: boolean) => ({
    open,
    onOpenChange: (next: boolean) => !next && setAdding(null),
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
        title={m.portfolios_new_question_pick()}
        description={m.portfolios_new_pick_description()}
      />
      {allocations.length === 0 ? (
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
        <>
          <p className="px-x4 pb-x2 t3-regular text-fg-neutral-subtle tabular-nums">
            {m.portfolios_list_stock_count({ count: allocations.length })}
          </p>
          <List>
            {allocations.map((a, index) => {
              const name = a.name || a.ticker;
              return (
                <Fragment key={stockKey(a)}>
                  {index > 0 && <ListDivider inset />}
                  <ListItem
                    alignItems="center"
                    title={name}
                    detail={`${a.market} · ${a.ticker}`}
                    suffix={
                      lockedKeys.has(stockKey(a)) ? undefined : (
                        <ActionButton
                          variant="ghost"
                          size="small"
                          layout="iconOnly"
                          aria-label={m.portfolios_weights_remove_label({ name })}
                          onClick={() =>
                            onAllocationsChange(
                              allocations.filter((other) => stockKey(other) !== stockKey(a))
                            )
                          }
                        >
                          <Icon svg={<IconXmarkLine />} />
                        </ActionButton>
                      )
                    }
                  />
                </Fragment>
              );
            })}
          </List>
          {lockedKeys.size > 0 && (
            <p className="px-x4 pt-x2 t4-regular text-fg-neutral-subtle">
              {m.portfolios_stocks_locked()}
            </p>
          )}
        </>
      )}
      <div className="flex flex-wrap justify-center gap-x2 pt-x2">
        <ActionButton variant="ghost" size="medium" onClick={() => setAdding("search")}>
          <Icon svg={<IconPlusLine />} />
          {m.portfolios_detail_stocks_add()}
        </ActionButton>
        <ActionButton variant="ghost" size="medium" onClick={() => setAdding("import")}>
          <Icon svg={<IconArrowDownHorizlineLine />} />
          {m.portfolios_detail_stocks_import()}
        </ActionButton>
      </div>

      <AddAllocationFlow
        {...sheetProps(adding === "search")}
        askPercent={false}
        disabledKeys={usedKeys}
        remainingPercent={0}
        onAdd={(stock, targetPercent) =>
          add([{ market: stock.market, ticker: stock.ticker, name: stock.name, targetPercent }])
        }
      />
      <ImportAllocationsSheet
        key={`import-${adding === "import"}`}
        {...sheetProps(adding === "import")}
        targetPortfolioId={portfolioId}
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
    </>
  );
}

/** 고른 종목마다 비중을 정한다 — 들어올 때 비중이 하나도 없으면 똑같이 나눠 둔다 (`withStartingWeights`). */
export function AllocationWeightsStep({
  allocations,
  onAllocationsChange,
  creating = false,
}: {
  allocations: NewAllocation[];
  onAllocationsChange: (allocations: NewAllocation[]) => void;
  /** 포트폴리오 만들기면 "나중에 바꿀 수 있어요" 를 덧붙인다 (이미 있는 포트폴리오를 고칠 때는 뺀다). */
  creating?: boolean;
}) {
  useCopyVersion();
  const rows = useMemo(
    (): WeightRow[] => allocations.map((a) => ({ ...a, key: stockKey(a) })),
    [allocations]
  );
  return (
    <>
      <StepHeading
        title={m.portfolios_new_question_stocks()}
        description={creating ? m.portfolios_new_stocks_description() : undefined}
      />
      <AllocationWeightsEditor
        rows={rows}
        onChange={(percents) =>
          onAllocationsChange(
            allocations.map((a) => ({ ...a, targetPercent: percents[stockKey(a)] ?? 0 }))
          )
        }
      />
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
