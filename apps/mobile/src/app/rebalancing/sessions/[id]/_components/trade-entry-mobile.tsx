"use client";

import { type ReactNode, useState } from "react";
import { IconMinusLine, IconPlusLine } from "@karrotmarket/react-monochrome-icon";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { formatMoneyDraft } from "@mobile/components/mobile/input-format";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { snapToTick, stepByTick, tickSize } from "@mobile/features/investments/utils/krx-tick-size";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type {
  RebalancingTask,
  RebalancingTaskStatus,
} from "@mobile/features/rebalancing/types/types";
import { affordableQuantity } from "@mobile/features/rebalancing/utils/affordable-quantity";
import { holdingQuantityFor } from "@mobile/features/rebalancing/utils/holding-quantity";
import { summarizeRebalancingPriceAsOf } from "@mobile/features/rebalancing/utils/rebalancing-price-as-of";
import {
  executedPriceOf,
  executedQuantityOf,
  filledQuantityOf,
  fillRebalancingTaskOrder,
  isPartiallyFilled,
  isRebalancingCompleted,
  openOrderOf,
  orderRebalancingTaskWith,
  rebalancingTaskStatus,
  remainingOrderQuantity,
  sessionAccountId,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import {
  buyShortfall,
  tradeCashPreview,
  tradeCashPreviewFor,
} from "@mobile/features/rebalancing/utils/trade-cash-check";
import { useTaskSecurityTypes } from "@mobile/features/rebalancing/utils/use-task-security-types";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { Checkbox } from "@mobile/seed-design/ui/checkbox";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import {
  SwipeableMenuSheetContent,
  SwipeableMenuSheetGroup,
  SwipeableMenuSheetItem,
  SwipeableMenuSheetRoot,
  SwipeableMenuSheetTrigger,
} from "@mobile/seed-design/ui/swipeable-menu-sheet";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { formatSignedWon, formatWithCommas, parseNumericString } from "@mobile/utils/number-format";
import { Icon, ResponsivePair } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { SnapshotPriceBanner } from "./snapshot-price-banner";

/**
 * 매매 하나의 주문과 체결을 기록하는 화면 (대기 → 주문 → 체결).
 *
 * - 대기: 증권사에 넣은 주문 수량·주문가를 "주문 기록" 으로 남긴다. 시장가처럼 바로 체결됐으면
 *   "바로 체결" 로 건너뛴다.
 * - 주문: 잔량과 주문가가 채워져 있어 대부분 그대로 "체결 기록" 만 누른다. 잔량보다 적게 넣으면
 *   "부분 체결 기록" — 체결된 만큼 쌓고 나머지는 주문 중으로 남아 나중에 추가로 체결하거나 취소한다.
 *   "주문 취소" 로 대기로 돌린다 (부분 체결됐으면 "잔량 취소" — 체결된 만큼으로 체결을 마친다).
 *   주문 내역의 "정정" 으로 주문 수량·주문가를 고친다 (증권사 앱의 정정/취소와 같은 흐름). 정정은
 *   따로 들어가야 한다 — 체결 입력을 주문과 다르게 고친 게 정정인지 다른 값으로 체결된 건지 알 수 없다.
 * - 체결: 기록한 값을 고치거나 "체결 취소" 로 주문(또는 대기)으로 되돌린다.
 *
 * 체결은 실제로 사고판 수량과 체결 가격으로 기록한다. 예수금은 이 수량 × 가격으로
 * 계산하므로 둘 다 실제 체결값을 넣어야 한다 — 실수하면 안 되는 입력이라 시트가 아니라 화면으로 둔다
 * (키보드가 올라와도 공간이 넉넉하고, 쓸어내려 실수로 닫히지 않는다).
 *
 * - 가격은 호가 단위(ETF 5원 등)에 맞춘다. −/+ 는 한 호가씩, 직접 입력은 입력을 마치면 가장 가까운
 *   호가로 맞춘다.
 * - 이 매수까지 반영한 주문가능금액이 마이너스면 모자란 금액을 보여 주고, 사용자가 확인해야 기록한다
 *   (체결 전 매수 주문 금액은 예수금에서 묶인 것으로 본다). 모자란 금액은 완료할 때 계좌 현금에
 *   마이너스(미수)로 남는다. 수량·가격을 바꿔 모자란 금액이 달라지면 다시 확인한다.
 * - 대기 중인 매매는 권장 수량과 시작 시점 가격(이전에 체결을 기록했다 취소했으면 그 값)으로 채운다.
 */
export function TradeEntryMobile({ sessionId, taskId }: { sessionId: string; taskId: string }) {
  useCopyVersion();
  const session = useRebalancingStore((s) => s.sessions.find((x) => x.id === sessionId));
  const task = session?.tasks.find((t) => t.id === taskId);
  const { pop } = useFlow();

  if (!session || !task) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.rebalancing_trade_not_found_title()}
          description={m.common_not_found_description()}
          primaryActionProps={{ children: m.common_go_back(), onClick: () => pop() }}
        />
      </div>
    );
  }
  if (isRebalancingCompleted(session)) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.rebalancing_trade_ended_title()}
          description={m.rebalancing_trade_ended_description()}
          primaryActionProps={{ children: m.common_go_back(), onClick: () => pop() }}
        />
      </div>
    );
  }
  // 다른 매매로 바꿔 들어오면 입력을 새로 채운다.
  return <TradeEntryForm key={task.id} sessionId={session.id} task={task} />;
}

/**
 * 매매 하나의 기록 폼. 매매 입력 화면과 진행 중 리밸런싱의 단계(`rebalancing-steps.tsx`)가 함께 쓴다.
 * `embedded` 면 단계 화면이 종목·수량·가격 기준을 이미 크게 보여 주므로 기준 시각 배너와 첫 줄을
 * 빼고, 단계를 옮길 때마다 키보드가 올라오지 않게 자동 포커스하지 않는다. 기록하면 `onDone`
 * (기본은 화면 닫기).
 */
export function TradeEntryForm({
  sessionId,
  task,
  embedded = false,
  footerTop,
  onDone,
}: {
  sessionId: string;
  task: RebalancingTask;
  embedded?: boolean;
  /** `embedded` 하단 고정 바에서 행동 버튼 위에 붙일 것 (다 끝냈을 때 "리밸런싱 완료하기"). */
  footerTop?: ReactNode;
  onDone?: () => void;
}) {
  useCopyVersion();
  const session = useRebalancingStore((s) => s.sessions.find((x) => x.id === sessionId))!;
  const completeTaskWith = useRebalancingStore((s) => s.completeTaskWith);
  const fillTaskOrder = useRebalancingStore((s) => s.fillTaskOrder);
  const orderTaskWith = useRebalancingStore((s) => s.orderTaskWith);
  const cancelTaskOrder = useRebalancingStore((s) => s.cancelTaskOrder);
  const toggleTask = useRebalancingStore((s) => s.toggleTask);
  const status = rebalancingTaskStatus(task);
  const priceAsOf = summarizeRebalancingPriceAsOf([task]);
  const account = useInvestmentStore((s) =>
    s.investments.find((inv) => inv.id === sessionAccountId(session))
  );
  const { pop } = useFlow();
  const done = onDone ?? (() => pop());

  const partial = isPartiallyFilled(task);
  const filled = filledQuantityOf(task);
  const remaining = remainingOrderQuantity(task);
  // 주문했으면 잔량·주문가로, 체결했으면 기록한 체결 값으로, 아니면 권장 값으로 채운다.
  const [quantityDraft, setQuantityDraft] = useState(() =>
    draftOf(status === "ordered" ? remaining : (executedQuantityOf(task) ?? task.quantity))
  );
  const [priceDraft, setPriceDraft] = useState(() =>
    draftOf(status === "ordered" ? openOrderOf(task)?.price : (executedPriceOf(task) ?? task.price))
  );
  // 주문 정정 중 — 입력 칸이 체결 값이 아니라 주문 값을 고친다.
  const [amending, setAmending] = useState(false);
  // 주문한 뒤에는 "다 거래됐어요" 한 번이 기본이다 — 입력칸은 일부만 거래됐을 때만 연다.
  const [partialInput, setPartialInput] = useState(false);
  const quantity = parseNumericString(quantityDraft);
  const price = parseNumericString(priceDraft);
  const quantityOk = isPositive(quantity);
  const priceOk = isPositive(price);
  const securityTypeOf = useTaskSecurityTypes(session.tasks);
  const securityType = securityTypeOf(task);
  const tick = priceOk ? tickSize(price, securityType) : null;
  // 기록할 가격은 호가에 맞춘 값이다 — 금액과 예수금도 그 값으로 계산한다.
  const tradePrice = priceOk ? snapToTick(price, securityType) : null;
  const amount = quantityOk && tradePrice !== null ? Math.round(quantity * tradePrice) : null;
  const isOrderInput = status === "pending" || amending;
  // 주문 중인 매매의 체결 입력은 이번에 체결된 수량 — 잔량보다 적으면 부분 체결이다.
  const fillingOrder = status === "ordered" && !amending;
  const partialFill = fillingOrder && quantityOk && quantity < remaining;
  // 주문대로 다 거래됐는지 확인만 하는 화면 — 주문 값과 같은 입력칸을 겹쳐 보이지 않는다.
  const confirming = fillingOrder && !partialInput;
  // 단계 화면에서 끝난 거래는 결과만 — 기록을 고칠 때만 입력칸을 연다.
  const [editingDone, setEditingDone] = useState(false);
  const viewingDone = embedded && status === "filled" && !editingDone;
  // 부분 체결된 주문은 이미 체결된 수량보다 많게만 정정할 수 있다.
  const amendTooSmall = amending && quantityOk && quantity <= filled;
  // 계좌가 지워졌으면 예수금을 알 수 없어 확인하지 않는다.
  const cash =
    account && quantityOk && tradePrice !== null && !amendTooSmall
      ? fillingOrder
        ? tradeCashPreviewFor(
            account,
            session,
            task.id,
            fillRebalancingTaskOrder(session, task.id, quantity, tradePrice)
          )
        : amending
          ? tradeCashPreviewFor(
              account,
              session,
              task.id,
              orderRebalancingTaskWith(session, task.id, quantity, tradePrice)
            )
          : tradeCashPreview(account, session, task.id, quantity, tradePrice)
      : null;
  const shortfall = cash !== null ? buyShortfall(task.action, cash) : 0;
  const shortOfCash = shortfall > 0;
  // 확인한 모자란 금액 — 수량·가격이 바뀌어 금액이 달라지면 확인이 풀린다.
  const [confirmedShortfall, setConfirmedShortfall] = useState<number | null>(null);
  const shortfallConfirmed = shortOfCash && confirmedShortfall === shortfall;
  const canSave =
    quantityOk && tradePrice !== null && !amendTooSmall && (!shortOfCash || shortfallConfirmed);
  // 매수가 모자랄 때 지금 살 수 있는 최대 수량.
  const affordable =
    cash !== null && shortOfCash && tradePrice !== null
      ? affordableQuantity(cash.before, tradePrice)
      : 0;
  const held = account ? holdingQuantityFor(account.holdings ?? [], task) : null;
  const oversold = task.action === "sell" && held !== null && quantityOk && quantity > held;
  const differs =
    !fillingOrder && quantityOk && task.quantity !== null && quantity !== task.quantity;
  const setPrice = (next: number) => setPriceDraft(formatWithCommas(next));

  const recordFill = () => {
    if (!canSave || tradePrice === null) return;
    if (fillingOrder) {
      fillTaskOrder(session.id, task.id, quantity, tradePrice);
    } else {
      completeTaskWith(session.id, task.id, quantity, tradePrice);
    }
    done();
  };
  const recordOrder = () => {
    if (!canSave || tradePrice === null) return;
    orderTaskWith(session.id, task.id, quantity, tradePrice);
    done();
  };
  const cancelOrder = () => {
    cancelTaskOrder(session.id, task.id);
    done();
  };
  const unfill = () => {
    toggleTask(session.id, task.id);
    done();
  };
  const startAmend = () => {
    // 정정은 주문 전체 수량을 고친다.
    setQuantityDraft(draftOf(openOrderOf(task)?.quantity));
    setPriceDraft(draftOf(openOrderOf(task)?.price));
    setAmending(true);
  };
  const stopAmend = () => {
    setQuantityDraft(draftOf(remaining));
    setPriceDraft(draftOf(openOrderOf(task)?.price));
    setAmending(false);
  };
  const saveAmend = () => {
    if (!canSave || tradePrice === null) return;
    orderTaskWith(session.id, task.id, quantity, tradePrice);
    // 고친 주문을 저장하면 같은 할 일의 "다 거래됐어요" 확인으로 돌아온다 — 다른 단계로 넘어가지 않는다.
    setQuantityDraft(draftOf(quantity - filled));
    setPriceDraft(draftOf(tradePrice));
    setPartialInput(false);
    setAmending(false);
  };

  // 행동 버튼. 비슷한 위계 두 개는 나란히(긴 라벨은 위아래로 — ResponsivePair), 취소처럼 물러나는
  // 버튼과 함께면 3:7 로 위계를 드러낸다 (SEED Action Button 배치 지침).
  const dismiss = (label: string, onClick: () => void) => (
    <ActionButton
      variant="neutralWeak"
      size="large"
      flexGrow={3}
      className="basis-0"
      onClick={onClick}
    >
      {label}
    </ActionButton>
  );
  const primary = (label: string, onClick: () => void, grow?: number) => (
    <ActionButton
      // 하단에 "리밸런싱 완료하기" 가 있으면 그게 화면의 단 하나의 Solid 다 (SEED: CTA 하나).
      variant={embedded && footerTop ? "neutralWeak" : "neutralSolid"}
      size="large"
      flexGrow={grow}
      className={grow ? "basis-0" : undefined}
      disabled={!canSave}
      onClick={onClick}
    >
      {label}
    </ActionButton>
  );
  const actions = viewingDone ? null : confirming ? (
    <ResponsivePair gap="x3">
      <ActionButton variant="neutralWeak" size="large" onClick={() => setPartialInput(true)}>
        {m.rebalancing_trade_partially_filled()}
      </ActionButton>
      {/* 남은 주문 수량·주문가 그대로 체결로 기록한다. */}
      {primary(m.rebalancing_trade_all_filled(), recordFill)}
    </ResponsivePair>
  ) : status === "pending" && !amending ? (
    <ResponsivePair gap="x3">
      {/* 시장가처럼 주문하자마자 체결됐으면 주문 기록을 건너뛴다. */}
      <ActionButton variant="neutralWeak" size="large" disabled={!canSave} onClick={recordFill}>
        {m.rebalancing_trade_filled_now()}
      </ActionButton>
      {primary(primaryLabel("pending"), recordOrder)}
    </ResponsivePair>
  ) : (
    <div className="flex gap-x2">
      {amending && dismiss(m.rebalancing_trade_cancel_edit(), stopAmend)}
      {fillingOrder &&
        // 일부만 거래됨 입력을 접고 다시 주문대로 확인하는 화면으로.
        dismiss(m.common_cancel(), () => {
          setQuantityDraft(draftOf(remaining));
          setPriceDraft(draftOf(openOrderOf(task)?.price));
          setPartialInput(false);
        })}
      {status === "filled" &&
        (embedded
          ? // 고치기를 접고 결과 보기로 — 기록 취소는 결과 화면의 링크로 한다.
            dismiss(m.common_cancel(), () => {
              setQuantityDraft(draftOf(executedQuantityOf(task) ?? task.quantity));
              setPriceDraft(draftOf(executedPriceOf(task) ?? task.price));
              setEditingDone(false);
            })
          : dismiss(m.rebalancing_trade_undo_record(), unfill))}
      {primary(
        amending
          ? m.rebalancing_trade_save_amend()
          : fillingOrder
            ? m.rebalancing_trade_record()
            : primaryLabel(status),
        amending ? saveAmend : recordFill,
        7
      )}
    </div>
  );

  return (
    <>
      {/* 주문을 넣을 때 보는 가격이 시작 시점 기준이라는 것과, 오래됐으면 그 경고. */}
      {!embedded && priceAsOf && status !== "filled" && (
        <SnapshotPriceBanner summary={priceAsOf} live />
      )}
      <div className={cn("flex flex-col px-x4", embedded ? "gap-x3 pb-x1" : "gap-x6 pt-x4 pb-x6")}>
        {!embedded && (
          <p className="t4-regular text-fg-neutral-muted tabular-nums">{headline(task)}</p>
        )}

        {status === "ordered" && !amending && <OrderLine task={task} embedded={embedded} />}

        {!confirming && !viewingDone && (
          <>
            <StepperField
              label={quantityLabel(task.action, isOrderInput, fillingOrder && partial)}
              value={quantityDraft}
              onValueChange={(value) => setQuantityDraft(formatMoneyDraft(value))}
              suffix={m.rebalancing_trade_unit_shares()}
              canStep={quantityOk}
              // 1주씩 움직이고 1주 아래로는 내려가지 않는다.
              onStep={(direction) =>
                setQuantityDraft(formatWithCommas(Math.max(1, quantity + direction)))
              }
              stepLabel={m.rebalancing_trade_step_share()}
              autoFocus={!embedded}
              hint={
                fillingOrder ? (
                  // 단계 화면에서는 다 거래됐으면 위 주문 카드와 같은 말이라 일부만 거래될 때만 알린다.
                  embedded && !partialFill ? null : (
                    fillHint(remaining, quantityOk ? quantity : null)
                  )
                ) : amending && partial ? (
                  <span className={cn(amendTooSmall && "text-fg-critical")}>
                    {m.rebalancing_trade_amend_too_small({ filled: formatWithCommas(filled) })}
                  </span>
                ) : task.quantity === null ? null : differs ? (
                  // 권장 수량은 시작할 때 계산한 계획이라, 다르게 사고팔면 그 차이는 다른 매매에 반영되지 않는다.
                  <span className="text-fg-warning">
                    {m.rebalancing_trade_quantity_differs({
                      quantity: formatWithCommas(task.quantity),
                    })}
                  </span>
                ) : embedded ? null : (
                  // 단계 화면은 위에 추천 수량을 크게 보여 준다.
                  m.rebalancing_task_planned_quantity({
                    quantity: formatWithCommas(task.quantity),
                  })
                )
              }
            />

            <StepperField
              label={
                isOrderInput
                  ? m.rebalancing_trade_price_ordered()
                  : m.rebalancing_trade_price_filled()
              }
              value={priceDraft}
              onValueChange={(value) => setPriceDraft(formatMoneyDraft(value))}
              suffix={m.rebalancing_trade_unit_won()}
              canStep={priceOk}
              onStep={(direction) => setPrice(stepByTick(price, direction, securityType))}
              stepLabel={m.rebalancing_trade_step_tick()}
              // 직접 입력한 값은 입력을 마치면 가장 가까운 호가로 맞춘다.
              onBlur={() => priceOk && setPrice(snapToTick(price, securityType))}
              hint={
                embedded && priceOk
                  ? null
                  : priceHint(task, tick, priceOk ? price : null, isOrderInput)
              }
            />

            <dl className="bg-bg-neutral-weak rounded-r3 flex flex-col gap-y-x2 px-x4 py-x3">
              <SummaryRow label={m.rebalancing_trade_amount_label()}>
                {amount !== null
                  ? m.rebalancing_task_amount({ amount: formatWithCommas(amount) })
                  : "-"}
              </SummaryRow>
              {/* 쓸 수 있는 돈은 목록에서 본다 — 단계 화면은 총 금액만. */}
              {cash && !embedded && (
                <SummaryRow label={m.rebalancing_trade_cash_label()}>
                  <span className="text-fg-neutral-muted font-normal">
                    {formatSignedWon(cash.before)} →{" "}
                  </span>
                  <span className={cn(cash.after < 0 && "text-fg-critical")}>
                    {formatSignedWon(cash.after)}
                  </span>
                </SummaryRow>
              )}
            </dl>
          </>
        )}

        {oversold && (
          <Callout
            tone="warning"
            description={m.rebalancing_trade_oversold({ held: formatWithCommas(held) })}
          />
        )}
        {shortOfCash && (
          <div className="flex flex-col items-start gap-x3">
            <p className="t4-regular text-fg-critical tabular-nums">
              {m.rebalancing_trade_shortfall({ amount: formatWithCommas(shortfall) })}
            </p>
            <Checkbox
              label={m.rebalancing_trade_shortfall_confirm({
                amount: formatWithCommas(shortfall),
              })}
              checked={shortfallConfirmed}
              onCheckedChange={(checked) => setConfirmedShortfall(checked ? shortfall : null)}
              tone="neutral"
            />
            {affordable > 0 && (
              <ActionButton
                variant="neutralWeak"
                size="small"
                onClick={() => setQuantityDraft(formatWithCommas(affordable))}
              >
                {m.rebalancing_trade_use_affordable({ quantity: formatWithCommas(affordable) })}
              </ActionButton>
            )}
          </div>
        )}

        {/* 끝난 거래·주문을 바꾸는 건 드문 일이라 버튼 하나로 모으고 메뉴 시트에서 고른다.
            되돌리는 동작은 Critical 톤으로 구분한다 (SEED Menu Sheet). */}
        {viewingDone && (
          <ChangeMenu
            label={m.rebalancing_trade_change_record()}
            editLabel={m.rebalancing_trade_edit_record()}
            onEdit={() => setEditingDone(true)}
            undoLabel={m.rebalancing_trade_undo_record()}
            onUndo={unfill}
          />
        )}
        {confirming && (
          <ChangeMenu
            label={m.rebalancing_trade_change_order()}
            editLabel={m.rebalancing_trade_edit_order()}
            onEdit={startAmend}
            undoLabel={
              partial
                ? m.rebalancing_trade_cancel_remaining_order()
                : m.rebalancing_trade_cancel_order()
            }
            onUndo={cancelOrder}
          />
        )}

        {/* 단계 화면은 이 단계의 행동(CTA)을 하단 고정 바에 둔다 — SEED: Solid CTA 하나 + Weak 보조. */}
        {/* 완료 버튼이 하단에 있으면 이 단계의 버튼은 본문에 둔다 — 하단 바에는 굵은 버튼 하나만. */}
        {embedded && !footerTop ? actions && <BottomAction>{actions}</BottomAction> : actions}
        {embedded && footerTop && <BottomAction>{footerTop}</BottomAction>}
      </div>
    </>
  );
}

/** 드물게 쓰는 "고치기 / 취소" 를 모은 입구 버튼과 SEED Swipeable Menu Sheet. */
function ChangeMenu({
  label,
  editLabel,
  onEdit,
  undoLabel,
  onUndo,
}: {
  label: string;
  editLabel: string;
  onEdit: () => void;
  undoLabel: string;
  onUndo: () => void;
}) {
  return (
    <SwipeableMenuSheetRoot>
      <SwipeableMenuSheetTrigger asChild>
        <ActionButton variant="neutralWeak" size="small" className="self-start">
          {label}
        </ActionButton>
      </SwipeableMenuSheetTrigger>
      <SwipeableMenuSheetContent aria-label={label}>
        <SwipeableMenuSheetGroup>
          <SwipeableMenuSheetItem label={editLabel} onClick={onEdit} />
          <SwipeableMenuSheetItem label={undoLabel} tone="critical" onClick={onUndo} />
        </SwipeableMenuSheetGroup>
      </SwipeableMenuSheetContent>
    </SwipeableMenuSheetRoot>
  );
}

/**
 * 증권사에 넣어 둔 주문. 단계 화면은 위 큰 글씨에 "가격에 n주" 가 있어 일부만 거래됐을 때만
 * "주문 111주 중 60주 거래됨" 을 보인다. 매매 입력 화면은 주문 수량·가격을 한 줄로 함께 보인다.
 */
function OrderLine({ task, embedded }: { task: RebalancingTask; embedded: boolean }) {
  const quantity = openOrderOf(task)?.quantity ?? 0;
  const partial = isPartiallyFilled(task);
  if (embedded && !partial) return null;
  return (
    <div className="flex flex-col gap-x0_5">
      {!embedded && (
        <p className="t4-regular text-fg-neutral-muted tabular-nums">
          {m.rebalancing_trade_order_line({
            quantity: formatWithCommas(quantity),
            price: formatWithCommas(openOrderOf(task)?.price ?? 0),
          })}
        </p>
      )}
      {partial && (
        <p className="t4-medium tabular-nums">
          {m.rebalancing_trade_order_partial({
            quantity: formatWithCommas(quantity),
            filled: formatWithCommas(filledQuantityOf(task)),
          })}
        </p>
      )}
    </div>
  );
}

/** 라벨 + [− 입력 +] + 안내 한 줄. 수량(1주씩)과 체결 가격(한 호가씩)이 같은 모양을 쓴다. */
function StepperField({
  label,
  value,
  onValueChange,
  suffix,
  canStep,
  onStep,
  stepLabel,
  onBlur,
  autoFocus,
  hint,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  suffix: string;
  /** 지금 값이 유효해 −/+ 로 움직일 수 있는가. */
  canStep: boolean;
  onStep: (direction: 1 | -1) => void;
  /** 버튼 접근성 이름에 쓰는 한 번에 움직이는 양 ("1주", "한 호가"). */
  stepLabel: string;
  onBlur?: () => void;
  autoFocus?: boolean;
  hint: ReactNode;
}) {
  return (
    <div>
      <p className="t4-medium mb-x2">{label}</p>
      <div className="flex items-center gap-x2">
        <ActionButton
          variant="neutralWeak"
          size="large"
          layout="iconOnly"
          aria-label={m.rebalancing_trade_step_down({ step: stepLabel })}
          disabled={!canStep}
          onClick={() => onStep(-1)}
        >
          <Icon svg={<IconMinusLine />} />
        </ActionButton>
        <div className="min-w-0 flex-1">
          <TextField
            value={value}
            onValueChange={({ value: next }) => onValueChange(next)}
            suffix={suffix}
          >
            <TextFieldInput
              aria-label={label}
              inputMode="numeric"
              placeholder="0"
              autoFocus={autoFocus}
              onBlur={onBlur}
            />
          </TextField>
        </div>
        <ActionButton
          variant="neutralWeak"
          size="large"
          layout="iconOnly"
          aria-label={m.rebalancing_trade_step_up({ step: stepLabel })}
          disabled={!canStep}
          onClick={() => onStep(1)}
        >
          <Icon svg={<IconPlusLine />} />
        </ActionButton>
      </div>
      {hint && <p className="t3-regular text-fg-neutral-subtle mt-x2 tabular-nums">{hint}</p>}
    </div>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-x3">
      <dt className="t4-regular text-fg-neutral-muted shrink-0">{label}</dt>
      <dd className="t5-bold min-w-0 text-right tabular-nums">{children}</dd>
    </div>
  );
}

function primaryLabel(status: RebalancingTaskStatus): string {
  switch (status) {
    case "pending":
      return m.rebalancing_trade_primary_pending();
    case "ordered":
      return m.rebalancing_trade_primary_ordered();
    case "filled":
      return m.rebalancing_trade_primary_filled();
  }
}

const isPositive = (value: number) => Number.isFinite(value) && value > 0;

// 평균 체결가처럼 원 아래 자리가 있는 값은 원 단위로 채운다.
const draftOf = (value: number | null | undefined) =>
  value !== null && value !== undefined && value > 0 ? formatWithCommas(Math.round(value)) : "";

function quantityLabel(
  action: RebalancingTask["action"],
  isOrderInput: boolean,
  partial: boolean
): string {
  if (isOrderInput) return m.rebalancing_trade_quantity_ordered();
  return partial
    ? m.rebalancing_trade_quantity_more({ action })
    : m.rebalancing_trade_quantity_traded({ action });
}

/** 주문 체결 입력 아래: "잔량 32주" / 잔량보다 적으면 "잔량 32주 중 · 나머지 20주는 주문 중으로 남아요". */
function fillHint(remaining: number, quantity: number | null): string {
  if (quantity === null || quantity >= remaining) {
    return m.rebalancing_trade_fill_hint({ remaining: formatWithCommas(remaining) });
  }
  return m.rebalancing_trade_fill_hint_partial({
    remaining: formatWithCommas(remaining),
    rest: formatWithCommas(remaining - quantity),
  });
}

/** "사기 · 계산 40주 · 11,800원 기준" / 주문했으면 "매수 주문 중 · …", 체결했으면 "매수 체결 · …". */
function headline(task: RebalancingTask): string {
  const label = m.rebalancing_trade_status_label({
    action: task.action,
    status: isPartiallyFilled(task) ? "partial" : rebalancingTaskStatus(task),
  });
  if (task.quantity === null) return label;
  const quantity = formatWithCommas(task.quantity);
  return task.price !== null
    ? m.rebalancing_trade_headline_with_price({
        label,
        quantity,
        price: formatWithCommas(task.price),
      })
    : m.rebalancing_trade_headline({ label, quantity });
}

/** 가격 칸 아래: "호가 5원 · 시작 시점 기준가 11,800원". 호가 단위를 모르면 그 부분은 뺀다. */
function priceHint(
  task: RebalancingTask,
  tick: number | null,
  price: number | null,
  isOrderInput: boolean
): string {
  if (price === null) {
    return isOrderInput
      ? m.rebalancing_trade_price_hint_order_empty()
      : m.rebalancing_trade_price_hint_fill_empty();
  }
  const parts: string[] = [];
  if (tick !== null)
    parts.push(m.rebalancing_trade_price_hint_tick({ tick: formatWithCommas(tick) }));
  if (task.price !== null) {
    parts.push(m.rebalancing_trade_price_hint_start({ price: formatWithCommas(task.price) }));
  }

  return parts.join(" · ");
}
