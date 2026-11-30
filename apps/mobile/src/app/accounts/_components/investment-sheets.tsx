"use client";

import { useRef, useState } from "react";
import { IconCheckmarkFatFill } from "@karrotmarket/react-monochrome-icon";
import { formatMoneyDraft } from "@mobile/components/mobile/input-format";
import { StockSearchSheet } from "@mobile/features/investments/components/stock-search-sheet";
import type { HoldingsSortOption } from "@mobile/features/investments/stores/investment-store";
import type { Stock } from "@mobile/features/investments/types/stock";
import type { AccountSortOption } from "@mobile/features/investments/utils/sort-accounts";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { parseNumericString } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export type SortOptionList<T extends string> = ReadonlyArray<{ value: T; label: string }>;

/**
 * 보유 종목 정렬 (store 에 저장). 계좌 상세·홈 "종목" 탭·데스크탑이 같은 설정을 쓴다.
 * 그릴 때마다 부른다 — 받은 문구(`useCopyVersion`)로 바로 바뀐다.
 */
export const holdingsSortOptions = (): SortOptionList<HoldingsSortOption> => [
  { value: "evalDesc", label: m.accounts_holdings_sort_value_desc() },
  { value: "evalAsc", label: m.accounts_holdings_sort_value_asc() },
  { value: "priceDesc", label: m.accounts_holdings_sort_price_desc() },
  { value: "priceAsc", label: m.accounts_holdings_sort_price_asc() },
  { value: "nameAsc", label: m.accounts_holdings_sort_name_asc() },
  { value: "nameDesc", label: m.accounts_holdings_sort_name_desc() },
];

/** 투자 홈의 계좌 목록 정렬. */
export const accountSortOptions = (): SortOptionList<AccountSortOption> => [
  { value: "evalDesc", label: m.accounts_list_sort_value_desc() },
  { value: "evalAsc", label: m.accounts_list_sort_value_asc() },
];

export function sortOptionLabel<T extends string>(options: SortOptionList<T>, value: T): string {
  return options.find((o) => o.value === value)?.label ?? m.accounts_sort_default();
}

export function SortSheet<T extends string>({
  open,
  onOpenChange,
  title,
  options,
  value,
  onChange,
}: SheetProps & {
  title: string;
  options: SortOptionList<T>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <BottomSheetRoot open={open} onOpenChange={onOpenChange}>
      <BottomSheetContent title={title} showHandle>
        <BottomSheetBody>
          <List>
            {options.map((option) => (
              <ListButtonItem
                key={option.value}
                title={option.label}
                suffix={
                  option.value === value ? (
                    <Icon svg={<IconCheckmarkFatFill />} color="fg.brand" />
                  ) : undefined
                }
                onClick={() => {
                  onChange(option.value);
                  onOpenChange(false);
                }}
              />
            ))}
          </List>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheetRoot>
  );
}

/**
 * 종목 추가: 검색 시트에서 종목을 고르면 수량 입력 시트로 넘어간다.
 */
export function AddHoldingFlow({
  open,
  onOpenChange,
  existingHoldingKeys,
  onAdd,
}: SheetProps & {
  existingHoldingKeys: Set<string>;
  onAdd: (stock: Stock, quantity: number) => void;
}) {
  useCopyVersion();
  const [stock, setStock] = useState<Stock | null>(null);
  // 종목을 고르면 수량 시트가 열리며 포커스가 넘어가고, 검색 시트는 "바깥 포커스"로 닫히며
  // onOpenChange(false) 를 부른다. 그 콜백은 선택 전 렌더의 클로저(stock=null)일 수 있어
  // 흐름 전체를 닫아버리므로, 선택 여부는 ref 로 바로 확인한다.
  const selectedRef = useRef(false);
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<string>();

  const close = () => {
    selectedRef.current = false;
    setStock(null);
    setQuantity("");
    setError(undefined);
    onOpenChange(false);
  };

  const submit = () => {
    const parsed = parseNumericString(quantity);
    if (!stock) return;
    if (!quantity || !(parsed > 0)) {
      setError(m.accounts_add_holding_quantity_invalid());
      return;
    }
    onAdd(stock, parsed);
    close();
  };

  return (
    <>
      <StockSearchSheet
        open={open && !stock}
        onOpenChange={(next) => {
          if (!next && !selectedRef.current) close();
        }}
        onSelect={(selected) => {
          selectedRef.current = true;
          setStock(selected);
        }}
        disabledKeys={existingHoldingKeys}
        title={m.accounts_add_holding_title()}
      />
      <BottomSheetRoot open={open && !!stock} onOpenChange={(next) => !next && close()}>
        <BottomSheetContent
          title={stock?.name ?? m.accounts_add_holding_quantity_title()}
          description={stock ? `${stock.market} · ${stock.ticker}` : undefined}
          showHandle
        >
          <BottomSheetBody>
            <TextField
              label={m.accounts_add_holding_quantity_label()}
              value={quantity}
              onValueChange={({ value }) => setQuantity(formatMoneyDraft(value))}
              suffix={m.accounts_add_holding_quantity_unit()}
              invalid={!!error}
              errorMessage={error}
            >
              <TextFieldInput inputMode="numeric" placeholder="0" autoFocus />
            </TextField>
          </BottomSheetBody>
          <BottomSheetFooter>
            <ActionButton size="large" className="w-full" onClick={submit}>
              {m.accounts_add_holding_submit()}
            </ActionButton>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheetRoot>
    </>
  );
}
