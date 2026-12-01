"use client";

import { useMemo, useState } from "react";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { stockPriceKey, useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { sumCash } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import {
  applyRebalancingToAccount,
  type CashChange,
  type HoldingChange,
} from "@mobile/features/rebalancing/utils/apply-rebalancing-to-account";
import { formatQuantityChange } from "@mobile/features/rebalancing/utils/format-quantity-change";
import { computeRebalancingResult } from "@mobile/features/rebalancing/utils/rebalancing-result";
import {
  executedPriceOf,
  isPartiallyFilled,
  rebalancingTaskStatus,
  sessionAccountId,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Callout } from "@mobile/seed-design/ui/callout";
import { Checkbox } from "@mobile/seed-design/ui/checkbox";
import { formatSignedWon, formatWithCommas } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";

/** 포트폴리오에서 통화를 찾지 못한 새 보유 종목의 통화 — 지금은 국내 주식만 다룬다. */

/**
 * 리밸런싱을 완료하는 확인 시트. 반영되는 종목별 수량 변화(전 → 후, 증감)와 예수금 변화만
 * 보여준다 — 최종 비중은 완료한 뒤 리밸런싱 화면의 "리밸런싱 결과" 에서 본다.
 * "계좌에 반영하기"(기본 체크)를 켜 두면 매매한 수량과 예수금 변화를 계좌에 반영하고,
 * 반영 후 포트폴리오 구성을 기록에 남긴다.
 */
export function CompleteRebalancingSheet({
  session,
  open,
  onOpenChange,
  onCompleted,
}: {
  session: RebalancingSession;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 완료·중단을 기록한 뒤. */
  onCompleted?: () => void;
}) {
  useCopyVersion();
  const account = useInvestmentStore((s) =>
    s.investments.find((inv) => inv.id === sessionAccountId(session))
  );
  const replaceInvestment = useInvestmentStore((s) => s.replaceInvestment);
  const portfolio = usePortfolioStore((s) =>
    s.portfolios.find((p) => p.id === session.portfolioId)
  );
  const completeRebalancing = useRebalancingStore((s) => s.completeRebalancing);
  const [applyToAccount, setApplyToAccount] = useState(true);

  // 미리보기와 실제 반영에 같은 계산을 쓴다.
  const preview = useMemo(() => {
    if (!account) return null;
    return applyRebalancingToAccount(account, session);
  }, [account, session]);

  // 결과 비중의 가격: 이번에 매매한 종목은 실제 체결 가격, 나머지는 지금 시세.
  const { prices: livePrices } = useStockPrices(preview?.account.holdings ?? []);

  const canApply = preview !== null;
  const uncheckedCount = session.tasks.filter((t) => rebalancingTaskStatus(t) !== "filled").length;
  const orderedCount = session.tasks.filter((t) => rebalancingTaskStatus(t) === "ordered").length;
  const partialCount = session.tasks.filter(isPartiallyFilled).length;
  // 남은 매매가 있으면 "완료"가 아니라 "중단"이다.
  const stopping = uncheckedCount > 0;
  const willApply = canApply && applyToAccount;

  // 반영할 변화가 있을 때만 버튼에 반영 여부를 적는다.
  const hasChanges =
    preview !== null &&
    (preview.holdingChanges.length > 0 || preview.cash.before !== preview.cash.after);

  const submit = () => {
    if (willApply && preview) {
      replaceInvestment(preview.account);
      const prices = new Map<string, number>();
      for (const [key, point] of livePrices) prices.set(key, point.close);
      for (const task of session.tasks) {
        // 매매한 종목은 실제 체결 가격(부분 체결이면 평균가), 남은 매매는 시작 시점 가격.
        const price = executedPriceOf(task) ?? task.price;
        if (price !== null) prices.set(stockPriceKey(task.market, task.ticker), price);
      }
      const result = portfolio
        ? computeRebalancingResult(
            preview.account,
            portfolio.allocations,
            prices,
            preview.holdingChanges,
            // 결과에 예수금 변화(전 → 후)를 보여주려고 반영 전 예수금 합을 함께 남긴다.
            { cashBefore: sumCash(account) }
          )
        : null;
      completeRebalancing(session.id, result);
    } else {
      completeRebalancing(session.id);
    }
    onOpenChange(false);
    onCompleted?.();
  };

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent
        title={stopping ? m.rebalancing_complete_title_stop() : m.rebalancing_complete_title()}
        showHandle
      >
        <BottomSheetBody>
          {stopping && (
            <Callout
              tone="warning"
              description={[
                m.rebalancing_complete_stop_notice({ count: uncheckedCount }),
                partialCount > 0
                  ? m.rebalancing_complete_stop_partial({ count: partialCount })
                  : null,
                orderedCount > 0
                  ? m.rebalancing_complete_stop_ordered({ count: orderedCount })
                  : null,
              ]
                .filter((sentence) => sentence !== null)
                .join(" ")}
              className="mb-x4"
            />
          )}
          {preview ? (
            <>
              <Checkbox
                label={m.rebalancing_complete_apply()}
                checked={applyToAccount}
                onCheckedChange={setApplyToAccount}
                size="large"
                tone="neutral"
              />
              {applyToAccount ? (
                <ApplyPreview holdingChanges={preview.holdingChanges} cash={preview.cash} />
              ) : (
                <p className="t4-regular text-fg-neutral-muted mt-x2">
                  {m.rebalancing_complete_record_only_notice()}
                </p>
              )}
              {applyToAccount && preview.skipped.length > 0 && (
                <p className="t3-regular text-fg-warning mt-x2">
                  {m.rebalancing_complete_skipped({
                    names: preview.skipped.map((t) => t.name || t.ticker).join(", "),
                  })}
                </p>
              )}
            </>
          ) : (
            <p className="t4-regular text-fg-neutral-muted">
              {m.rebalancing_complete_account_deleted()}
            </p>
          )}
        </BottomSheetBody>
        <BottomSheetFooter>
          <ActionButton size="large" className="w-full" onClick={submit}>
            {m.rebalancing_complete_submit({
              apply: hasChanges ? (applyToAccount ? "apply" : "record") : "none",
              kind: stopping ? "stop" : "complete",
            })}
          </ActionButton>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/**
 * 계좌에 반영될 종목별 수량 변화와 예수금 변화. 반영되는 종목은 모두 보여주고, 길어지면
 * 이 목록만 스크롤된다. 종목명이 잘리지 않게 두 줄 (위: 이름 · 증감, 아래: 전 → 후 · 체결 가격).
 * 예수금은 체결 가격 × 수량으로 계산하므로 가격을 함께 보여 확인할 수 있게 한다.
 */
function ApplyPreview({
  holdingChanges,
  cash,
}: {
  holdingChanges: HoldingChange[];
  cash: CashChange;
}) {
  const cashChanged = cash.before !== cash.after;
  if (holdingChanges.length === 0 && !cashChanged) {
    return (
      <p className="t4-regular text-fg-neutral-muted mt-x2">
        {m.rebalancing_complete_no_changes()}
      </p>
    );
  }
  return (
    <>
      {cash.after < 0 && (
        // 주문가능금액이 모자란 채로 기록한 매수 — 모자란 금액은 계좌 현금에 마이너스(미수)로 남는다.
        <Callout
          tone="critical"
          description={m.rebalancing_complete_cash_short({
            shortfall: formatWithCommas(-cash.after),
            after: formatSignedWon(cash.after),
          })}
          className="mt-x2"
        />
      )}
      <ul
        // seed-ignore: 반영 목록만 스크롤해 위의 "계좌에 반영하기" 체크박스와 아래 버튼이 늘 보이게 하는 높이 — BottomSheet 는 본문 전체를 스크롤할 뿐이고 SEED 에 화면 높이 토큰이 없다
        className="divide-stroke-neutral-subtle mt-x2 max-h-[45dvh] divide-y overflow-y-auto"
      >
        {holdingChanges.map((change) => {
          const delta = change.after - change.before;
          const price = executedPriceOf(change.task);
          return (
            <ChangeRow
              key={change.task.id}
              label={change.task.name || change.task.ticker}
              aside={
                <span className={delta > 0 ? "text-fg-positive" : "text-fg-critical"}>
                  {m.rebalancing_complete_quantity_change({ change: formatQuantityChange(delta) })}
                </span>
              }
              before={m.rebalancing_task_quantity({ quantity: formatWithCommas(change.before) })}
              after={m.rebalancing_task_quantity({ quantity: formatWithCommas(change.after) })}
              price={
                price !== null
                  ? m.rebalancing_complete_filled_price({
                      price: formatWithCommas(Math.round(price)),
                    })
                  : undefined
              }
            />
          );
        })}
        {cashChanged && (
          <ChangeRow
            label={m.rebalancing_complete_cash_label()}
            aside={
              cash.after < 0 ? (
                <span className="text-fg-critical">
                  {m.rebalancing_complete_cash_short_badge()}
                </span>
              ) : undefined
            }
            before={formatSignedWon(cash.before)}
            after={formatSignedWon(cash.after)}
            afterClassName={cash.after < 0 ? "text-fg-critical" : undefined}
          />
        )}
      </ul>
    </>
  );
}

function ChangeRow({
  label,
  aside,
  before,
  after,
  price,
  afterClassName,
}: {
  label: string;
  aside?: React.ReactNode;
  before: string;
  after: string;
  /** 체결 가격 (주당). 예수금 줄에는 없다. */
  price?: string;
  /** "후" 값의 글자색 (모자란 예수금은 critical). */
  afterClassName?: string;
}) {
  return (
    <li className="py-x2">
      <div className="flex items-baseline gap-x3">
        <span className="t4-medium min-w-0 flex-1 break-keep">{label}</span>
        {aside && <span className="t4-bold shrink-0 tabular-nums">{aside}</span>}
      </div>
      <div className="t3-regular text-fg-neutral-muted mt-x0_5 flex items-baseline gap-x3 tabular-nums">
        <p className="min-w-0 flex-1">
          {before} →{" "}
          <span className={cn("text-fg-neutral font-bold", afterClassName)}>{after}</span>
        </p>
        {price && <span className="shrink-0">{price}</span>}
      </div>
    </li>
  );
}
