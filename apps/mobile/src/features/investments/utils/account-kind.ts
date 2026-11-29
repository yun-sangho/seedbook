import type { AccountKind } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";

/** 계좌 종류의 보여 줄 이름. 모르는 값(새 앱이 더한 종류)은 "기타 계좌". */
export function accountKindLabel(kind: AccountKind | string): string {
  switch (kind) {
    case "general":
      return m.accounts_kind_general();
    case "isa":
      return m.accounts_kind_isa();
    case "irp":
      return m.accounts_kind_irp();
    case "pension":
      return m.accounts_kind_pension();
    case "foreign":
      return m.accounts_kind_foreign();
    default:
      return m.accounts_kind_other();
  }
}

/** 새 계좌의 기본 이름 — "<종류 이름> <번호>". */
export function defaultAccountName(kind: AccountKind, n: number): string {
  return m.accounts_new_default_name({ kind: accountKindLabel(kind), n: String(n) });
}
