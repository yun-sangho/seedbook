import type { ValuedAccount } from "../types/types";

const nameCollator = new Intl.Collator("ko");

export const ACCOUNT_SORT_OPTION_VALUES = ["evalDesc", "evalAsc"] as const;

export type AccountSortOption = (typeof ACCOUNT_SORT_OPTION_VALUES)[number];

/** 기본값 — 평가액 높은 순. */
export const DEFAULT_ACCOUNT_SORT_OPTION: AccountSortOption = "evalDesc";

/**
 * 계좌 목록 정렬. 평가액은 지금 평가금액 `value` 기준 (총 평가금액 요약과 같은 값).
 * 평가액이 같으면 이름 순, 그것도 같으면 원래 순서(store 를 되살린 순서 — 어느 기기에서나 같다)를 유지한다.
 */
export function sortAccounts<T extends Pick<ValuedAccount, "value" | "accountName">>(
  accounts: T[],
  option: AccountSortOption
): T[] {
  const direction = option === "evalDesc" ? -1 : 1;
  return [...accounts].sort(
    (a, b) =>
      direction * ((a.value || 0) - (b.value || 0)) ||
      nameCollator.compare(a.accountName, b.accountName)
  );
}
