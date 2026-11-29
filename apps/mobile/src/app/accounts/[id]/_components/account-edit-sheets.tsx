"use client";

import { useId, useState } from "react";
import { ConfirmDialog } from "@mobile/components/mobile/confirm-dialog";
import { formatMoneyDraft, signMoneyDraft } from "@mobile/components/mobile/input-format";
import { MoneyField } from "@mobile/components/mobile/money-field";
import { ACCOUNT_COLORS } from "@mobile/features/investments/types/constants";
import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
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
import { RadioGroup, RadioGroupField } from "@seed-design/react";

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
          삭제
        </ActionButton>
      )}
      <ActionButton size="large" flexGrow onClick={onSave}>
        저장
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
                label="모자란 금액이에요 (마이너스, 미수)"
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
  onDelete: () => void;
}) {
  const [quantity, setQuantity] = useState(() => toDraft(holding.quantity));
  const parsed = parseNumericString(quantity);
  const subtotal = price !== null && parsed > 0 ? price * parsed : null;

  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent
        title={holding.name || holding.ticker || "종목"}
        description={
          holding.market && holding.ticker ? `${holding.market} · ${holding.ticker}` : undefined
        }
        showHandle
      >
        <BottomSheetBody>
          <TextField
            label="보유 수량"
            value={quantity}
            onValueChange={({ value }) => setQuantity(formatMoneyDraft(value))}
            suffix="주"
            description={
              price === null
                ? "시세 정보 없음"
                : `주당 ${price.toLocaleString()}원${subtotal !== null ? ` · 평가 ${numberToKorean(subtotal)}` : ""}`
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
            onDelete={() => {
              onDelete();
              onOpenChange(false);
            }}
          />
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/** 계좌 이름 / 색상 / 삭제. */
export function AccountSettingsSheet({
  open,
  onOpenChange,
  item,
  onRename,
  onColorChange,
  onDelete,
}: SheetProps & {
  item: InvestmentItem;
  onRename: (name: string) => void;
  onColorChange: (color: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(item.accountName);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const colorLabelId = useId();

  return (
    <>
      <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent title="계좌 수정" showHandle>
          <BottomSheetBody>
            <div className="flex flex-col gap-x5">
              <TextField
                label="계좌 이름"
                value={name}
                onValueChange={({ value }) => setName(value)}
              >
                <TextFieldInput placeholder="계좌 이름" />
              </TextField>
              <div>
                <p id={colorLabelId} className="t4-medium text-fg-neutral mb-x2">
                  색상
                </p>
                {/* SEED 에 색 견본 고르기가 없어 RadioGroup 프리미티브에 견본 모양만 입힌다. */}
                <RadioGroupField.Root.Primitive
                  value={item.color}
                  onValueChange={onColorChange}
                  aria-labelledby={colorLabelId}
                  className="flex flex-wrap gap-x2"
                >
                  {ACCOUNT_COLORS.map((color) => (
                    <RadioGroup.Item.Primitive
                      key={color}
                      value={color}
                      className="data-checked:border-stroke-neutral-contrast data-focus-visible:outline-stroke-focus-ring size-x8 rounded-full border-2 border-transparent data-focus-visible:outline-2"
                      style={{ backgroundColor: color }}
                    >
                      <RadioGroup.ItemHiddenInput aria-label={`색상 ${color}`} />
                    </RadioGroup.Item.Primitive>
                  ))}
                </RadioGroupField.Root.Primitive>
              </div>
            </div>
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
        title={`"${item.accountName}" 계좌를 삭제할까요?`}
        description="보유 종목, 현금, 기록이 모두 삭제됩니다."
        onConfirm={() => {
          onDelete();
          onOpenChange(false);
        }}
      />
    </>
  );
}
