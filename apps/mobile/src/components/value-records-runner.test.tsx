import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useStockPriceStore } from "@mobile/features/investments/stores/stock-price-store";
import { readLocalValueRecords } from "@mobile/features/investments/utils/value-records-storage";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import {
  __resetAccountForTests,
  accountStorage,
  activateAccount,
} from "@mobile/lib/account-storage";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ValueRecordsRunner } from "./value-records-runner";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const PORTFOLIO = "22222222-2222-4222-8222-222222222222";

function setHoldings(quantity: number) {
  useInvestmentStore.setState({
    investments: [
      {
        id: ACCOUNT,
        accountName: "ISA",
        country: "KR",
        accountKind: "general",
        principal: 0,
        holdings: [{ id: "h", market: "KOSPI", ticker: "005930", name: "삼성전자", quantity }],
        cashItems: [{ id: "c", label: "예수금", amount: 1_000 }],
        color: "#000000",
      },
    ],
  });
}

function linkPortfolio() {
  usePortfolioStore.setState({
    portfolios: [
      {
        id: PORTFOLIO,
        name: "노후",
        color: "#000000",
        allocations: [],
        accountIds: [ACCOUNT],
        driftMode: "relative",
        driftThresholdPercent: 5,
        goals: [],
        driftSince: null,
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
    ],
  });
}

/** 삼성전자 지금 시세 100원 (캐시에 있다 — 받으러 가지 않는다). */
function cachePrice(close = 100) {
  useStockPriceStore.setState({
    entries: {
      "KOSPI:005930": {
        point: { close, date: "2026-12-03", asOf: "2026-12-03T06:30:00.000Z", kind: "close" },
        fetchedAt: Date.now(),
      },
    },
  });
}

/** 기록은 비동기 대기열로 돈다 — 끝날 때까지 기다린다. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

const kinds = async () =>
  (await readLocalValueRecords()).accounts.map((r) => [r.detail.kind, r.totalValue]);

beforeEach(async () => {
  window.localStorage.clear();
  __resetAccountForTests();
  await activateAccount("user-1");
  usePortfolioStore.setState({ portfolios: [] });
  cachePrice();
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("ValueRecordsRunner", () => {
  it("writes today's auto line at the live value when the app opens in local mode", async () => {
    setHoldings(3);
    linkPortfolio();

    render(<ValueRecordsRunner />);
    await settle();

    const { accounts, portfolios } = await readLocalValueRecords();
    expect(accounts.map((r) => [r.detail.kind, r.totalValue])).toEqual([["auto", 1_300]]);
    expect(portfolios.map((r) => [r.detail.kind, r.totalValue])).toEqual([["auto", 1_300]]);
  });

  it("records a holdings change a moment after it stops changing, with the total after it", async () => {
    setHoldings(3);
    render(<ValueRecordsRunner />);
    await settle();
    vi.useFakeTimers();

    act(() => setHoldings(4));
    act(() => setHoldings(5));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    vi.useRealTimers();
    await settle();

    expect(await kinds()).toEqual([
      ["auto", 1_300],
      ["quantity_changed", 1_500],
    ]);
  });

  it("updates today's auto line when a newer price arrives", async () => {
    setHoldings(3);
    render(<ValueRecordsRunner />);
    await settle();
    vi.useFakeTimers();

    act(() => cachePrice(200));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    vi.useRealTimers();
    await settle();

    expect(await kinds()).toEqual([["auto", 1_600]]);
  });

  it("records nothing in cloud mode", async () => {
    setHoldings(3);
    accountStorage.setItem("seedbook.storageMode", "cloud");

    render(<ValueRecordsRunner />);
    await settle();

    expect(await kinds()).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
