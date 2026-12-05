import { type CSSProperties, Fragment, useState } from "react";
import { IconXmarkLine } from "@karrotmarket/react-monochrome-icon";
import { sanitizePercentDraft } from "@mobile/components/mobile/input-format";
import { MAX_TOTAL_PERCENT } from "@mobile/features/portfolio/types/constants";
import { splitEvenly } from "@mobile/features/portfolio/utils/split-evenly";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListDivider, ListItem } from "@mobile/seed-design/ui/list";
import { TextField, TextFieldInput } from "@mobile/seed-design/ui/text-field";
import { parseNumericString } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/** 비중을 고칠 종목 한 줄. `key` 는 화면이 종목을 알아보는 값 (포트폴리오 상세는 비중 id, 만들기는 종목 키). */
export interface WeightRow {
  key: string;
  name: string;
  market: string;
  ticker: string;
  targetPercent: number;
}

// 비중 칸: "100.0" 과 % 가 들어가는 너비 (SEED 크기 토큰은 x16 까지라 둘을 더한다).
const PERCENT_FIELD_STYLE: CSSProperties = {
  width: "calc(var(--seed-dimension-x16) + var(--seed-dimension-x6))",
};

const toDraft = (percent: number) => (percent === 0 ? "" : String(percent));
const parsePercent = (draft: string) => {
  const parsed = draft === "" ? 0 : parseNumericString(draft);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** 비중 합계 (0.1% 단위 — 33.3% 세 개가 99.89999… 가 되지 않게). */
export const weightTotal = (percents: number[]) =>
  Math.round(percents.reduce((sum, p) => sum + p, 0) * 10) / 10;

/**
 * 종목 비중을 한 화면에서 고친다 — 행마다 비중 칸, 위에 합계·남은 비중·"똑같이 나누기". 포트폴리오 만들기의
 * 비중 단계와 포트폴리오 상세의 "비중 수정" 이 같이 쓴다. 적는 중인 글자("12.")는 여기서 쥐고, 바뀔 때마다
 * 종목별 숫자를 `onChange` 로 알린다. `onRemove` 를 주면 행마다 빼기 버튼이 생긴다.
 */
export function AllocationWeightsEditor({
  rows,
  onChange,
  onRemove,
}: {
  rows: WeightRow[];
  onChange: (percents: Record<string, number>) => void;
  onRemove?: (key: string) => void;
}) {
  useCopyVersion();
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(rows.map((row) => [row.key, toDraft(row.targetPercent)]))
  );
  const draftOf = (row: WeightRow) => drafts[row.key] ?? toDraft(row.targetPercent);
  const total = weightTotal(rows.map((row) => parsePercent(draftOf(row))));
  const remaining = Math.round((MAX_TOTAL_PERCENT - total) * 10) / 10;

  const apply = (next: Record<string, string>) => {
    setDrafts(next);
    onChange(
      Object.fromEntries(rows.map((row) => [row.key, parsePercent(next[row.key] ?? draftOf(row))]))
    );
  };
  const splitAll = () => {
    const percents = splitEvenly(rows.length);
    apply(Object.fromEntries(rows.map((row, i) => [row.key, toDraft(percents[i] ?? 0)])));
  };

  return (
    <>
      <div className="flex items-center justify-between gap-x2 px-x4 pb-x2 t3-regular tabular-nums">
        <span className="text-fg-neutral-subtle">
          {m.portfolios_detail_stocks_summary({ count: rows.length })}{" "}
          <span className={cn(remaining === 0 && "text-fg-positive")}>
            {m.portfolios_detail_stocks_total({ percent: total.toFixed(1) })}
          </span>
          {remaining > 0 && (
            <>
              {" · "}
              <span className="text-fg-warning">
                {m.portfolios_new_stocks_remaining({ percent: remaining.toFixed(1) })}
              </span>
            </>
          )}
          {remaining < 0 && (
            <>
              {" · "}
              <span className="text-fg-critical">
                {m.portfolios_new_stocks_over({ percent: (-remaining).toFixed(1) })}
              </span>
            </>
          )}
        </span>
        {rows.length > 1 && (
          <ActionButton variant="ghost" size="small" bleedX="asPadding" onClick={splitAll}>
            {m.portfolios_weights_split_evenly()}
          </ActionButton>
        )}
      </div>
      <List>
        {rows.map((row, index) => {
          const name = row.name || row.ticker;
          return (
            <Fragment key={row.key}>
              {index > 0 && <ListDivider inset />}
              <ListItem
                alignItems="center"
                title={name}
                detail={`${row.market} · ${row.ticker}`}
                suffix={
                  <span className="flex items-center gap-x1">
                    <TextField
                      style={PERCENT_FIELD_STYLE}
                      value={draftOf(row)}
                      onValueChange={({ value }) =>
                        apply({ ...drafts, [row.key]: sanitizePercentDraft(value) })
                      }
                      suffix="%"
                    >
                      <TextFieldInput
                        inputMode="decimal"
                        placeholder="0"
                        className="text-right tabular-nums"
                        aria-label={m.portfolios_weights_input_label({ name })}
                      />
                    </TextField>
                    {onRemove && (
                      <ActionButton
                        variant="ghost"
                        size="small"
                        layout="iconOnly"
                        aria-label={m.portfolios_weights_remove_label({ name })}
                        onClick={() => onRemove(row.key)}
                      >
                        <Icon svg={<IconXmarkLine />} />
                      </ActionButton>
                    )}
                  </span>
                }
              />
            </Fragment>
          );
        })}
      </List>
    </>
  );
}
