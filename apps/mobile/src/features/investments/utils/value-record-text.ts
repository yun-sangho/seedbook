import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import type { AccountRecordDetail, PortfolioRecordDetail } from "@seedbook/domain/v1/value-record";

/** 기록 한 줄의 제목 — 줄에 남은 그때 이름을 그대로 쓴다. 하루 한 줄 자동 반영은 "일별 기록". */
export function accountRecordTitle(detail: AccountRecordDetail): string {
  switch (detail.kind) {
    case "auto":
      return m.accounts_records_daily();
    case "account_added":
      return m.accounts_records_account_added();
    case "account_removed":
      return m.accounts_records_account_removed();
    case "holding_added":
      return m.accounts_records_holding_added({ name: detail.name, after: quantity(detail.after) });
    case "holding_removed":
      return m.accounts_records_holding_removed({
        name: detail.name,
        before: quantity(detail.before),
      });
    case "quantity_changed":
      return m.accounts_records_quantity_changed({
        name: detail.name,
        before: quantity(detail.before),
        after: quantity(detail.after),
      });
    case "cash_added":
      return m.accounts_records_cash_added({ name: detail.name, after: won(detail.after) });
    case "cash_removed":
      return m.accounts_records_cash_removed({ name: detail.name, before: won(detail.before) });
    case "cash_changed":
      return m.accounts_records_cash_changed({
        name: detail.name,
        before: won(detail.before),
        after: won(detail.after),
      });
    case "portfolio_linked":
      return m.accounts_records_portfolio_linked({ portfolio: detail.portfolioName ?? "" });
    case "portfolio_unlinked":
      return m.accounts_records_portfolio_unlinked({ portfolio: detail.portfolioName ?? "" });
  }
}

export function portfolioRecordTitle(detail: PortfolioRecordDetail): string {
  switch (detail.kind) {
    case "auto":
      return m.accounts_records_daily();
    case "account_linked":
      return m.portfolios_records_account_linked({ account: detail.accountName });
    case "account_unlinked":
      return m.portfolios_records_account_unlinked({ account: detail.accountName });
    case "rebalancing_completed":
      return m.portfolios_records_rebalancing_completed();
    case "criteria_changed":
      return m.portfolios_records_criteria_changed();
    case "drift_started":
      return m.portfolios_records_drift_started();
    case "drift_ended":
      return m.portfolios_records_drift_ended();
  }
}

const quantity = (value: number) => value.toLocaleString("ko-KR", { maximumFractionDigits: 8 });
const won = (value: number) => numberToKorean(value) || m.common_zero_won();
