import { useState } from "react";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { formatMoneyDraft, signMoneyDraft } from "@mobile/components/mobile/input-format";
import { MoneyField } from "@mobile/components/mobile/money-field";
import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Checkbox } from "@mobile/seed-design/ui/checkbox";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { numberToKorean, parseNumericString } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";

/*
 * 편집 시트들은 열릴 때마다 대상의 현재 값으로 폼을 초기화해야 한다.
 * 호출측이 `key` 로 대상 id 를 넘겨 리마운트시키는 방식을 쓴다.
 */

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function toDraft(value: number): string {
  return value > 0 ? value.toLocaleString() : "";
}

function SheetActions({ onSave, onDelete }: { onSave: () => void; onDelete?: () => void }) {
  return (
    <div className="flex w-full gap-x2">
      {onDelete && (
        <ActionButton variant="neutralWeak" size="large" onClick={onDelete}>
          {m.accounts_edit_delete()}
        </ActionButton>
      )}
      <ActionButton size="large" flexGrow onClick={onSave}>
        {m.accounts_edit_save()}
      </ActionButton>
    </div>
  );
}

/**
 * 금액 하나를 고치는 시트 (투자원금, 현금성 자산). `allowNegative` 면 마이너스(미수 — 주문가능금액이
 * 모자란 채로 매수한 금액)를 체크박스로 고를 수 있다. 숫자 키패드엔 마이너스 키가 없다.
 */
export function EditAmountSheet({
  open,
  onOpenChange,
  title,
  description,
  value,
  onSave,
  allowNegative = false,
}: SheetProps & {
  title: string;
  description?: string;
  value: number;
  onSave: (value: string) => void;
  allowNegative?: boolean;
}) {
  useCopyVersion();
  const [draft, setDraft] = useState(() => toDraft(allowNegative ? Math.abs(value) : value));
  const [negative, setNegative] = useState(() => allowNegative && value < 0);
  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title={title} description={description} showHandle>
        <BottomSheetBody>
          <MoneyField ariaLabel={title} value={draft} onValueChange={setDraft} autoFocus />
          {allowNegative && (
            <div className="mt-x3">
              <Checkbox
                label={m.accounts_edit_amount_negative()}
                checked={negative}
                onCheckedChange={setNegative}
                tone="neutral"
              />
            </div>
          )}
        </BottomSheetBody>
        <BottomSheetFooter>
          <SheetActions
            onSave={() => {
              onSave(signMoneyDraft(draft, negative));
              onOpenChange(false);
            }}
          />
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

export function EditHoldingSheet({
  open,
  onOpenChange,
  holding,
  price,
  onSave,
  onDelete,
}: SheetProps & {
  holding: StockHolding;
  price: number | null;
  onSave: (quantity: string) => void;
  /** 종목을 지운다. null 이면 지울 수 없다 (포트폴리오에 연결된 계좌). */
  onDelete: (() => void) | null;
}) {
  useCopyVersion();
  const [quantity, setQuantity] = useState(() => toDraft(holding.quantity));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const parsed = parseNumericString(quantity);
  const subtotal = price !== null && parsed > 0 ? price * parsed : null;
  const name = holding.name || holding.ticker || m.accounts_edit_holding_fallback_name();

  return (
    <>
      <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent
          title={name}
          description={
            holding.market && holding.ticker ? `${holding.market} · ${holding.ticker}` : undefined
          }
          showHandle
        >
          <BottomSheetBody>
            <TextField
              label={m.accounts_edit_holding_quantity_label()}
              value={quantity}
              onValueChange={({ value }) => setQuantity(formatMoneyDraft(value))}
              suffix={m.accounts_edit_holding_quantity_unit()}
              description={
                price === null
                  ? m.accounts_edit_holding_no_price()
                  : subtotal === null
                    ? m.accounts_edit_holding_price({ price: price.toLocaleString() })
                    : m.accounts_edit_holding_price_with_value({
                        price: price.toLocaleString(),
                        value: numberToKorean(subtotal),
                      })
              }
            >
              <TextFieldInput inputMode="numeric" placeholder="0" autoFocus />
            </TextField>
          </BottomSheetBody>
          <BottomSheetFooter>
            <SheetActions
              onSave={() => {
                onSave(quantity);
                onOpenChange(false);
              }}
              onDelete={onDelete ? () => setConfirmOpen(true) : undefined}
            />
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheetRoot>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={m.accounts_edit_holding_delete_confirm_title({ name })}
        onConfirm={() => {
          onDelete?.();
          onOpenChange(false);
        }}
      />
    </>
  );
}

/** 계좌 이름 / 삭제. */
export function AccountSettingsSheet({
  open,
  onOpenChange,
  item,
  onRename,
  onDelete,
}: SheetProps & {
  item: InvestmentItem;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  useCopyVersion();
  const [name, setName] = useState(item.accountName);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent title={m.accounts_edit_title()} showHandle>
          <BottomSheetBody>
            <TextField
              label={m.accounts_edit_name_label()}
              value={name}
              onValueChange={({ value }) => setName(value)}
            >
              <TextFieldInput placeholder={m.accounts_edit_name_placeholder()} />
            </TextField>
          </BottomSheetBody>
          <BottomSheetFooter>
            <SheetActions
              onSave={() => {
                onRename(name);
                onOpenChange(false);
              }}
              onDelete={() => setConfirmOpen(true)}
            />
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheetRoot>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={m.accounts_edit_delete_confirm_title({ name: item.accountName })}
        description={m.accounts_edit_delete_confirm_description()}
        onConfirm={() => {
          onDelete();
          onOpenChange(false);
        }}
      />
    </>
  );
}
