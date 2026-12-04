import { BUILD_1_0_0_CALLS, type CompatCall } from "./build-1.0.0";
import { arrayOf, int, nullable, obj, str } from "./shape";

/**
 * iOS 1.0.0(7) 내장 번들(커밋 `d307c2af`, `@seedbook/domain/supported-builds`)이 부르는 동기화 밖 API — 고정 사본이다
 * (규칙은 `build-1.0.0.ts`). 바이너리가 지원 목록에 있는 동안 고치지 않는다.
 *
 * 1.0.0(6) (`7382b2ad`) 과 견주어 바뀐 것은 계좌 기록뿐이다 (두 커밋의 `apps/mobile/src`·`packages/domain/src` 를
 * 비교해 확인, 2026-12-04): 계좌 총액 일별 기록(`/api/account-snapshots`)과 가격 기록 채우기
 * (`/api/stocks/price-history`)를 부르지 않고, 계좌·포트폴리오 기록(`/api/value-records`,
 * `features/investments/utils/value-records-storage.ts`)을 부른다. 나머지 요청은 1.0.0(6) 사본과 같다.
 */

/** 1.0.0(7) 이 부르지 않는 1.0.0(6) 요청. */
const NOT_CALLED = new Set(["account-snapshots-save", "account-snapshots", "stock-price-history"]);

/** `parseAccountValueRecords` (d307c2af) 가 남기는 줄 — 모양이 틀린 줄은 버린다. */
const accountValueRecord = obj({
  id: str,
  accountId: str,
  occurredAt: str,
  totalValue: int,
  detail: obj({ kind: str, accountName: str, portfolioName: nullable(str) }),
});

/** `parsePortfolioValueRecords` (d307c2af) 가 남기는 줄. */
const portfolioValueRecord = obj({
  id: str,
  portfolioId: str,
  occurredAt: str,
  totalValue: int,
  detail: obj({ kind: str, portfolioName: str }),
});

const PORTFOLIO_ID = "6a0e4b1c-2d3f-4a5b-9c6d-7e8f9a0b1c2d";

const VALUE_RECORD_CALLS: readonly CompatCall[] = [
  // local → cloud: 기기 기록을 올린다 (`uploadValueRecords` — 500줄씩, 응답은 `ok` 만 본다)
  {
    name: "value-records-save",
    method: "POST",
    path: "/api/value-records",
    account: true,
    bodyFrom: (ctx) => ({
      accounts: [
        {
          id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
          accountId: ctx.accountId,
          occurredAt: "2026-11-28T01:00:00.000Z",
          totalValue: 1300000,
          detail: {
            kind: "quantity_changed",
            market: ctx.stock.market,
            ticker: ctx.stock.ticker,
            name: ctx.stock.name,
            before: 1,
            after: 2,
            accountName: "계좌",
            portfolioName: "포트폴리오",
          },
        },
      ],
      portfolios: [
        {
          id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5c",
          portfolioId: PORTFOLIO_ID,
          occurredAt: "2026-11-28T01:00:00.000Z",
          totalValue: 1300000,
          detail: { kind: "account_linked", accountName: "계좌", portfolioName: "포트폴리오" },
        },
      ],
    }),
    status: 200,
  },
  // cloud 기록 탭·cloud → local (`fetchServerValueRecords` — 배열이 아니면 빈 목록으로 본다)
  {
    name: "value-records",
    method: "GET",
    path: "/api/value-records",
    account: true,
    status: 200,
    response: obj({
      accounts: arrayOf(accountValueRecord, { min: 1 }),
      portfolios: arrayOf(portfolioValueRecord, { min: 1 }),
    }),
  },
];

export const BUILD_1_0_0_7_CALLS: readonly CompatCall[] = BUILD_1_0_0_CALLS.flatMap((call) => {
  if (call.name === "account-snapshots-save") return VALUE_RECORD_CALLS;
  return NOT_CALLED.has(call.name) ? [] : [call];
});
