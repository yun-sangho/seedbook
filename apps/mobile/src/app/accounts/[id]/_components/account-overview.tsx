import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { RebalanceMark } from "@mobile/features/garden/components/rebalance-mark";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import {
  calculateReturnRate,
  formatReturnRate,
  formatSignedWon,
  formatWithCommas,
  numberToKorean,
} from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

/** 금액 옆 `!` 배지 크기 — 정원 목록 배지(16px)와 같다. */
const MARK_SIZE = 16;
const MAN_WON = 10_000;

/**
 * 계좌 상세 맨 위 — 평가금액(기준을 벗어났으면 옆에 `!`) → 수익 → 투자원금·현금성 자산 두 행.
 * 상세라서 만원 단위로 줄이지 않고 1원까지 보여준다. 두 행은 행 전체를 눌러 고친다.
 */
export function AccountOverview({
  value,
  principal,
  cashTotal,
  needsRebalance,
  onEditPrincipal,
  onEditCash,
}: {
  value: number;
  principal: number;
  cashTotal: number;
  needsRebalance: boolean;
  onEditPrincipal: () => void;
  onEditCash: () => void;
}) {
  useCopyVersion();
  const profit = value - principal;
  // 만원 단위 한글 금액은 큰 금액을 한눈에 읽게 덧붙인다 — 만원 미만이면 "0원" 이 되니 붙이지 않는다.
  const korean = Math.abs(value) >= MAN_WON ? numberToKorean(value) : null;

  return (
    <>
      <section className="px-x4 pt-x4 pb-x1">
        <p className="flex flex-wrap items-center gap-x-x2">
          <span className="t9-bold tabular-nums">
            {m.accounts_detail_total_won({ amount: formatWithCommas(Math.round(value)) })}
          </span>
          {korean && (
            <span className="t4-regular text-fg-neutral-subtle tabular-nums">{korean}</span>
          )}
          {needsRebalance && <RebalanceMark size={MARK_SIZE} />}
        </p>
        {principal > 0 ? (
          <p className={`t4-medium mt-x1 tabular-nums ${profitToneClass(profit)}`}>
            {formatProfitWon(profit)} ({formatReturnRate(calculateReturnRate(value, principal))})
          </p>
        ) : (
          <p className="t4-regular text-fg-neutral-subtle mt-x1">
            {m.accounts_detail_principal_hint()}
          </p>
        )}
      </section>
      <List>
        <AmountRow
          label={m.accounts_detail_principal_label()}
          value={
            principal
              ? m.accounts_detail_principal_value({ amount: formatWithCommas(principal) })
              : m.accounts_detail_principal_empty()
          }
          onClick={onEditPrincipal}
        />
        <AmountRow
          label={m.accounts_detail_cash_label()}
          value={formatSignedWon(cashTotal)}
          onClick={onEditCash}
        />
      </List>
    </>
  );
}

function AmountRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <ListButtonItem
      onClick={onClick}
      title={<span className="t5-regular text-fg-neutral-muted">{label}</span>}
      suffix={
        <>
          <span className="t5-medium text-fg-neutral tabular-nums">{value}</span>
          <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />
        </>
      }
    />
  );
}
