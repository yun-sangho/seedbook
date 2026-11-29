import { defineRecord } from "../define-record";
import { f } from "../fields";

/**
 * 계좌 종류 (코드값, 보여 줄 이름은 문구 카탈로그 `accounts_kind_*`). 값 추가는 확장 (open enum) — 옛 앱은 모르는
 * 값을 그대로 보관한다. 세제 혜택 계좌(ISA·IRP·연금저축)의 규칙을 값으로 판단할 수 있게 코드로 둔다.
 */
export const ACCOUNT_KINDS = ["general", "isa", "irp", "pension", "foreign", "other"] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

/**
 * 투자 계좌 (`investment_account`). `portfolioId` 가 계좌 ↔ 포트폴리오 연결의 원본이다 —
 * "한 계좌 = 한 포트폴리오" 가 필드 하나로 보장된다 (설계 §2.3).
 *
 * - 금액은 모두 원이라 통화 칸이 없다 (v5 에서 `currency` 를 지웠다).
 * - 평가금액은 저장하지 않는다 — 늘 보유 종목 × 시세 + 현금으로 계산한다 (v5 에서 `currentValue` 를 지웠다).
 *   계좌의 하루 평가 기록은 서버 `investment_account_snapshot` (cloud) 과 기기 기록 (local) 이다.
 * - `principal`: 사용자가 적은 투자 원금 (원).
 */
export const account = defineRecord({
  type: "account",
  table: "investment_account",
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    accountName: f.text(),
    accountKind: f.enum(ACCOUNT_KINDS, { default: "general" }),
    principal: f.money({ default: 0, normalize: ["finiteOrZero", "trunc"] }),
    color: f.text(),
    portfolioId: f.uuidRef({ nullable: true, default: null }),
  },
});
