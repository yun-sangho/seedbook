import type React from "react";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { m } from "@seedbook/domain/copy";
import { formatMoneyDraft, manwonDraftReading, moneyDraftReading } from "./input-format";

interface MoneyFieldProps {
  /**
   * 화면에 보이는 라벨. 시트 제목이 이미 같은 말을 하고 있으면 생략하고
   * `ariaLabel` 로 스크린리더용 이름만 준다.
   */
  label?: string;
  ariaLabel?: string;
  /** 쉼표 포함 표시 문자열. `parseNumericString` 으로 원 단위 숫자를 얻는다. */
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  errorMessage?: string;
  readOnly?: boolean;
  autoFocus?: boolean;
  /** 값이 있을 때 만원 단위 읽기 옆에 "초기화" 버튼을 보여준다. */
  clearable?: boolean;
  /** 만원 단위 읽기 뒤에 " · " 로 이어 붙일 설명들. 읽기와 같은 줄에 둬서 설명이 여러 줄로 늘지 않게 한다. */
  hints?: React.ReactNode[];
  /**
   * 칸에 적는 단위. `manwon` 이면 만원 수를 적고 (끝에 "만원"), 1억 이상일 때만 아래에 읽기("1억 5,000만원")를
   * 보여준다. 값은 그대로 적은 숫자라 원으로 바꾸는 것은 호출측이 한다.
   */
  unit?: "won" | "manwon";
}

/**
 * 원 단위 금액 입력. 숫자 키패드를 띄우고, 1만원 이상이면 아래에 만원 단위 읽기를 보여준다.
 */
export function MoneyField({
  label,
  ariaLabel,
  value,
  onValueChange,
  placeholder = "0",
  errorMessage,
  readOnly,
  autoFocus,
  clearable = false,
  hints = [],
  unit = "won",
}: MoneyFieldProps) {
  useCopyVersion();
  const reading = unit === "won" ? moneyDraftReading(value) : manwonDraftReading(value);
  const showClear = clearable && !readOnly && value !== "";
  return (
    <TextField
      label={label}
      value={value}
      onValueChange={({ value: next }) => onValueChange(formatMoneyDraft(next))}
      suffix={unit === "won" ? m.common_money_unit() : m.common_money_unit_manwon()}
      description={
        <DescriptionLine
          items={[
            reading,
            ...hints,
            showClear && (
              // 설명 줄 높이를 늘리지 않게 위아래 여백만큼 당긴다.
              <ActionButton
                variant="ghost"
                size="xsmall"
                color="fg.neutralMuted"
                fontWeight="regular"
                bleed="asPadding"
                onClick={() => onValueChange("")}
              >
                <span className="underline underline-offset-2">{m.common_money_clear()}</span>
              </ActionButton>
            ),
          ]}
        />
      }
      invalid={!!errorMessage}
      errorMessage={errorMessage}
      readOnly={readOnly}
    >
      <TextFieldInput
        inputMode="numeric"
        placeholder={placeholder}
        autoFocus={autoFocus}
        aria-label={label ? undefined : (ariaLabel ?? m.common_money_label())}
      />
    </TextField>
  );
}

/** 비어 있지 않은 항목만 " · " 로 잇는다. 모두 비면 설명을 두지 않는다. */
function DescriptionLine({ items }: { items: React.ReactNode[] }) {
  const shown = items.filter((item) => item !== undefined && item !== null && item !== false);
  if (shown.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-x1">
      {shown.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 항목 순서가 고정된 짧은 목록이다.
        <span key={i} className="flex items-center gap-x-x1">
          {i > 0 && <span aria-hidden>·</span>}
          {item}
        </span>
      ))}
    </span>
  );
}
