import {
  type AccountCountry,
  type AccountKind,
  accountKindsOf,
  DEFAULT_ACCOUNT_COUNTRY,
} from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";

type KindLabels = Partial<Record<AccountKind, () => string>> & { other: () => string };

/** 나라별 계좌 종류 이름 (`accounts_kind_<country>_<kind>`). 나라 표의 종류 + 옛 값(`LEGACY_ACCOUNT_KINDS`). */
const LABELS: Record<AccountCountry, KindLabels> = {
  KR: {
    general: () => m.accounts_kind_kr_general(),
    isa: () => m.accounts_kind_kr_isa(),
    irp: () => m.accounts_kind_kr_irp(),
    pension: () => m.accounts_kind_kr_pension(),
    foreign: () => m.accounts_kind_kr_foreign(),
    other: () => m.accounts_kind_kr_other(),
  },
};

/**
 * 계좌 종류의 보여 줄 이름. 모르는 종류(새 앱이 더한 값)는 그 나라의 "기타", 모르는 나라는 기본 나라(KR)의 이름표로
 * 찾는다.
 */
export function accountKindLabel(
  country: AccountCountry | string,
  kind: AccountKind | string
): string {
  const labels = accountKindsOf(country)
    ? LABELS[country as AccountCountry]
    : LABELS[DEFAULT_ACCOUNT_COUNTRY];
  const label = Object.hasOwn(labels, kind) ? labels[kind as AccountKind] : undefined;
  return (label ?? labels.other)();
}

/** 새 계좌의 기본 이름 — "<종류 이름> <번호>". */
export function defaultAccountName(country: AccountCountry, kind: AccountKind, n: number): string {
  return m.accounts_new_default_name({ kind: accountKindLabel(country, kind), n: String(n) });
}
